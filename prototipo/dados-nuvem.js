/*
 * Camada de dados na nuvem (Supabase).
 *
 * Mesma interface de dados.js, para a tela não precisar saber de onde vêm os dados:
 *   - Leitura: de um espelho em memória, sempre igual ao servidor.
 *   - Escrita: valida aqui (resposta rápida) e grava no servidor, que confere de novo
 *     (regras em supabase/schema.sql). Se o servidor recusar, o espelho é recarregado
 *     e a mensagem explica o motivo.
 *   - Ao vivo: qualquer mudança no banco chega por Realtime e o espelho é recarregado;
 *     também recarrega quando o app volta para a tela ou a internet volta.
 */
(function (raiz) {
  'use strict';

  const R = raiz.Regras;
  const D = raiz.Dados;
  const { ErroAgenda } = D;
  const DIAS_PASSADO = 120; // quanto histórico o aparelho mantém em memória

  // Quem entra no app. Igual à tabela usuario de supabase/schema.sql.
  // Ninguém digita e-mail: o login usa um e-mail interno fixo (<id>@agenda-clinica.app).
  const EQUIPE = [
    { id: 'u-recepcao', nome: 'Recepção' },
    { id: 'u-gleuberson', nome: 'Dr. Gleuberson' },
    { id: 'u-layane', nome: 'Dra. Layane' },
    { id: 'u-jackson', nome: 'Dr. Jackson' },
    { id: 'u-laura', nome: 'Dra. Laura' },
  ];
  const emailInterno = (usuarioId) => `${usuarioId}@agenda-clinica.app`;

  /* ---------- tradução banco (snake_case) ⇄ app (camelCase) ---------- */

  const deConsulta = (r) => ({
    id: r.id, paciente: r.paciente, profissionalId: r.profissional_id, salaId: r.sala_id, data: r.data,
    inicio: r.inicio, fim: r.fim, procedimento: r.procedimento || '', status: r.status,
    criadoPor: r.criado_por, atualizadoPor: r.atualizado_por, criadoEm: r.criado_em, versao: r.versao,
  });
  const paraConsulta = (c) => ({
    id: c.id, paciente: c.paciente, profissional_id: c.profissionalId, sala_id: c.salaId, data: c.data,
    inicio: c.inicio, fim: c.fim, procedimento: c.procedimento || '', status: c.status,
    criado_por: c.criadoPor, versao: c.versao,
  });
  const deProf = (r) => ({
    id: r.id, nome: r.nome, curto: r.curto, tipo: r.tipo, salaPreferencialId: r.sala_preferencial_id,
    cor: r.cor, ativo: r.ativo, removido: r.removido,
  });
  const paraProf = (p) => ({
    id: p.id, nome: p.nome, curto: p.curto, tipo: p.tipo, sala_preferencial_id: p.salaPreferencialId,
    cor: p.cor, ativo: p.ativo, removido: !!p.removido,
  });
  const deBloqueio = (r) => ({
    id: r.id, profissionalId: r.profissional_id, data: r.data, inicio: r.inicio, fim: r.fim, motivo: r.motivo, criadoPor: r.criado_por,
  });
  const paraBloqueio = (b) => ({
    id: b.id, profissional_id: b.profissionalId, data: b.data, inicio: b.inicio, fim: b.fim, motivo: b.motivo, criado_por: b.criadoPor,
  });

  function hojeLocal() {
    const a = new Date();
    return `${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, '0')}-${String(a.getDate()).padStart(2, '0')}`;
  }
  const clonar = (x) => JSON.parse(JSON.stringify(x));
  const porId = (lista) => new Map(lista.map((x) => [x.id, x]));
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function criarAgendaNuvem(opcoes) {
    const sb = raiz.supabase.createClient(opcoes.url, opcoes.chave, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'agenda-clinica-sessao' },
    });
    const aoMudar = opcoes.aoMudar || (() => {});
    const aoConexao = opcoes.aoConexao || (() => {});

    let espelho = null;   // última foto do servidor
    let pendente = null;  // o que a operação local quer gravar
    let eu = null;        // usuário logado (linha da tabela usuario)
    let canal = null;
    let online = true;

    const arm = {
      ler: () => (espelho ? clonar(espelho) : null),
      gravar: (d) => { pendente = d; },
      limpar: () => {},
    };
    const local = D.criarAgenda({ armazenamento: arm });

    function falhaServidor(err) {
      const msg = (err && err.message) || '';
      if (err && err.code === '23P01') return new ErroAgenda('Ih, nesse horário não dá. Alguém acabou de marcar.');
      if (msg.startsWith('VERSAO: ')) return new ErroAgenda(`${msg.slice(8)} Abre de novo pra ver como ficou.`);
      if (msg.startsWith('BLOQUEIO: ')) return new ErroAgenda(`Ih, nesse horário não dá: ${msg.slice(10)}`);
      if (msg.startsWith('PACIENTE: ')) return new ErroAgenda(msg.slice(10));
      if ((err && err.code === '23514') || /check constraint/i.test(msg)) return new ErroAgenda('O banco ainda não aceita esse horário. Falta rodar a atualização de horários no Supabase (SQL Editor).');
      if ((err && err.code === '42501') || /row-level security/i.test(msg)) return new ErroAgenda('Você não tem permissão pra isso.');
      if (/fetch|network|Failed/i.test(msg)) return new ErroAgenda('Sem conexão com o servidor. Tenta de novo em instantes.');
      return new ErroAgenda(msg || 'Não deu pra gravar. Tenta de novo.');
    }

    async function exigir(resposta) {
      const { data, error } = await resposta;
      if (error) throw error;
      return data;
    }

    /* ---------- leitura ---------- */

    async function recarregar() {
      const desde = R.somarDias(hojeLocal(), -DIAS_PASSADO);
      const [salas, profs, usuarios, consultas, pagamentos, bloqueios, historico] = await Promise.all([
        exigir(sb.from('sala').select('*').order('ordem')),
        exigir(sb.from('profissional').select('*').order('tipo', { ascending: false }).order('nome')),
        exigir(sb.from('usuario').select('id, nome, email, papel, profissional_id').order('id')),
        exigir(sb.from('consulta').select('*').gte('data', desde).neq('status', 'DESMARCADO')),
        exigir(sb.from('pagamento').select('consulta_id, forma, valor, parcelas').order('id')), // o banco só devolve os que a pessoa pode ver
        exigir(sb.from('bloqueio').select('*').gte('data', desde)),
        exigir(sb.from('historico').select('consulta_id, usuario_id, acao, quando').order('quando', { ascending: false }).limit(3000)),
      ]);
      const pg = {};
      for (const p of pagamentos) (pg[p.consulta_id] = pg[p.consulta_id] || []).push({ forma: p.forma, valor: Number(p.valor), parcelas: p.parcelas });
      espelho = {
        versaoEsquema: 1,
        salas: salas.map((s) => ({ id: s.id, nome: s.nome, ativa: s.ativa })),
        profissionais: profs.map(deProf),
        usuarios: usuarios.map((u) => ({ id: u.id, nome: u.nome, email: u.email, papel: u.papel, profissionalId: u.profissional_id })),
        consultas: consultas.map(deConsulta),
        pagamentos: pg,
        bloqueios: bloqueios.map(deBloqueio),
        historico: historico.reverse().map((h) => ({ consultaId: h.consulta_id, usuarioId: h.usuario_id, acao: h.acao, quando: h.quando })),
        seq: 100,
      };
      return espelho;
    }

    let agendado = null;
    function recarregarDepois() {
      clearTimeout(agendado);
      agendado = setTimeout(async () => {
        try { await recarregar(); aoMudar(); } catch (e) { /* tenta de novo na próxima mudança */ }
      }, 250);
    }

    function assinar() {
      if (canal) sb.removeChannel(canal);
      canal = sb.channel('agenda');
      for (const tabela of ['consulta', 'bloqueio', 'profissional', 'pagamento']) {
        canal.on('postgres_changes', { event: '*', schema: 'public', table: tabela }, recarregarDepois);
      }
      canal.subscribe((status) => {
        const ok = status === 'SUBSCRIBED';
        if (ok && !online) recarregarDepois(); // voltou: busca o que mudou enquanto estava fora
        online = ok;
        aoConexao(ok);
      });
    }

    // App voltou para a tela ou a internet voltou: confere tudo de novo.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && eu) recarregarDepois(); });
    window.addEventListener('online', () => { if (eu) { recarregarDepois(); assinar(); } });
    window.addEventListener('offline', () => { online = false; aoConexao(false); });

    /* ---------- escrita ---------- */

    async function enviar(antes, depois) {
      // profissionais (equipe)
      const pAntes = porId(antes.profissionais);
      for (const p of depois.profissionais) {
        const a = pAntes.get(p.id);
        if (!a) await exigir(sb.from('profissional').insert(paraProf(p)));
        else if (!igual(a, p)) await exigir(sb.from('profissional').update(paraProf(p)).eq('id', p.id).select('id'));
      }
      // bloqueios removidos
      const bDepois = porId(depois.bloqueios);
      for (const b of antes.bloqueios) {
        if (!bDepois.has(b.id)) await exigir(sb.from('bloqueio').delete().eq('id', b.id));
      }
      // consultas
      const cAntes = porId(antes.consultas);
      for (const c of depois.consultas) {
        const a = cAntes.get(c.id);
        if (!a) {
          await exigir(sb.from('consulta').insert(paraConsulta(c)));
        } else if (!igual(a, c)) {
          const linhas = await exigir(sb.from('consulta').update(paraConsulta(c)).eq('id', c.id).select('id'));
          if (!linhas || !linhas.length) throw new ErroAgenda('Essa não é sua pra mexer. Fala com a recepção ou com quem marcou.');
        }
      }
      // pagamentos (troca as partes da consulta que mudou)
      const ids = new Set([...Object.keys(antes.pagamentos), ...Object.keys(depois.pagamentos)]);
      for (const id of ids) {
        if (igual(antes.pagamentos[id], depois.pagamentos[id])) continue;
        await exigir(sb.from('pagamento').delete().eq('consulta_id', id));
        const partes = (depois.pagamentos[id] || []).map((p) => ({ consulta_id: id, forma: p.forma, valor: p.valor, parcelas: p.parcelas || 1 }));
        if (partes.length) await exigir(sb.from('pagamento').insert(partes));
      }
      // bloqueios novos
      const bAntes = porId(antes.bloqueios);
      for (const b of depois.bloqueios) {
        if (!bAntes.has(b.id)) await exigir(sb.from('bloqueio').insert(paraBloqueio(b)));
      }
    }

    /** Roda a operação no espelho (validação instantânea) e grava no servidor. */
    async function escrever(operacao, refazer) {
      if (!navigator.onLine) throw new ErroAgenda('Sem internet agora. Espera voltar pra mexer na agenda, assim ninguém marca em cima.');
      const antes = espelho;
      pendente = null;
      const resultado = operacao(); // erros de regra aparecem aqui, sem ir ao servidor
      if (!pendente) return resultado;
      const depois = pendente;
      pendente = null;
      try {
        await enviar(antes, depois);
        espelho = depois;
        recarregarDepois(); // confirma com o servidor (ids, versão, histórico)
        return resultado;
      } catch (err) {
        await recarregar().catch(() => {});
        aoMudar();
        // Com a agenda atualizada, refaz a checagem local para dizer exatamente quem ocupou o horário.
        if (refazer && err && err.code === '23P01') {
          try { pendente = null; refazer(); } catch (e) { pendente = null; throw e; }
          pendente = null;
        }
        throw err instanceof ErroAgenda ? err : falhaServidor(err);
      }
    }

    return {
      ErroAgenda,
      nuvem: true,

      /* sessão */
      async sessaoAtual() {
        const { data } = await sb.auth.getSession();
        return data && data.session ? data.session.user.email : null;
      },
      equipe: () => EQUIPE,
      async entrar(usuarioId, senha) {
        if (!usuarioId) throw new ErroAgenda('Escolhe quem é você.');
        const { error } = await sb.auth.signInWithPassword({ email: emailInterno(usuarioId), password: senha || '' });
        if (error) {
          const m = error.message || '';
          if (/invalid login credentials/i.test(m)) throw new ErroAgenda('Senha errada. Tenta de novo.');
          if (/not confirmed/i.test(m)) throw new ErroAgenda('Esse login ainda não foi confirmado no Supabase (falta marcar "Auto Confirm User").');
          if (/api ?key|jwt|unauthori[sz]ed/i.test(m)) throw new ErroAgenda('A chave do app no config.js não foi aceita pelo Supabase.');
          if (/fetch|network|failed/i.test(m)) throw new ErroAgenda('Não deu pra entrar agora. Confere a internet e tenta de novo.');
          throw new ErroAgenda('Não deu pra entrar: ' + m);
        }
      },
      /** Primeiro acesso: escolhe o nome, digita o código da clínica e cria a senha. O servidor confere o código. */
      async criarConta(usuarioId, codigo, senha) {
        if (!usuarioId) throw new ErroAgenda('Escolhe quem é você.');
        if (!(codigo || '').trim()) throw new ErroAgenda('Falta o código da clínica.');
        if ((senha || '').length < 6) throw new ErroAgenda('A senha precisa ter pelo menos 6 caracteres.');
        const { data, error } = await sb.auth.signUp({ email: emailInterno(usuarioId), password: senha, options: { data: { codigo: codigo.trim() } } });
        if (error) {
          if (/registered|exists/i.test(error.message)) throw new ErroAgenda('Esse nome já tem senha. Volta e entra normalmente.');
          if (/database|saving/i.test(error.message)) throw new ErroAgenda('Código da clínica errado.');
          throw new ErroAgenda('Não deu pra criar agora. Confere a internet e tenta de novo.');
        }
        if (!data || !data.session) throw new ErroAgenda('Falta um ajuste no Supabase: desligar "Confirm email". Avisa quem configurou o app.');
      },
      async sair() {
        if (canal) sb.removeChannel(canal);
        canal = null; eu = null; espelho = null;
        await sb.auth.signOut();
      },
      /** Carrega a agenda e devolve o usuário logado (ou erro se o e-mail não está na clínica). */
      async carregar() {
        const email = await this.sessaoAtual();
        if (!email) return null;
        await recarregar();
        eu = espelho.usuarios.find((u) => (u.email || '').toLowerCase() === email.toLowerCase()) || null;
        if (!eu) {
          await sb.auth.signOut();
          throw new ErroAgenda('Esse e-mail não está cadastrado na clínica. Fala com a recepção.');
        }
        assinar();
        return eu;
      },

      /* leitura: mesma interface do protótipo */
      iniciar() {},
      salas: () => local.salas(),
      profissionais: () => local.profissionais(),
      usuarios: () => local.usuarios(),
      usuario: (id) => local.usuario(id),
      nomeUsuario: (id) => local.nomeUsuario(id),
      consultasDoDia: (data) => local.consultasDoDia(data),
      consulta: (id) => local.consulta(id),
      bloqueiosDoDia: (data) => local.bloqueiosDoDia(data),
      historico: (id) => local.historico(id),
      pagamento: (u, id) => local.pagamento(u, id),
      verificar: (r) => local.verificar(r),

      /* escrita: valida aqui e grava no servidor */
      salvarConsulta: (u, dados) => escrever(() => local.salvarConsulta(u, dados), () => local.salvarConsulta(u, { ...dados, versao: undefined, id: undefined })),
      mudarStatus: (u, id, status) => escrever(() => local.mudarStatus(u, id, status)),
      desmarcar: (u, id) => escrever(() => local.desmarcar(u, id)),
      criarBloqueio: (u, dados) => escrever(() => local.criarBloqueio(u, dados)),
      removerBloqueio: (u, id) => escrever(() => local.removerBloqueio(u, id)),
      adicionarAvulso: (u, nome) => escrever(() => local.adicionarAvulso(u, nome)),
      alternarAtivo: (u, id) => escrever(() => local.alternarAtivo(u, id)),
      apagarAvulso: (u, id) => escrever(() => local.apagarAvulso(u, id)),
    };
  }

  raiz.DadosNuvem = { criarAgendaNuvem };
})(typeof window !== 'undefined' ? window : globalThis);
