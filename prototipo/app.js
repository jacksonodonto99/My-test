/* Tela do protótipo: folha do dia, marcação, detalhe, bloqueio e equipe. */
(function () {
  'use strict';

  const R = window.Regras;
  document.documentElement.lang = 'pt-BR';
  // Com window.CONFIG_NUVEM (config.js) a agenda vem do Supabase e é a mesma para todos, ao vivo.
  // Sem ela, é o protótipo que guarda tudo neste navegador.
  const NUVEM = !!(window.CONFIG_NUVEM && window.CONFIG_NUVEM.url && window.DadosNuvem);
  const agenda = NUVEM
    ? window.DadosNuvem.criarAgendaNuvem({
      url: window.CONFIG_NUVEM.url, chave: window.CONFIG_NUVEM.chave,
      aoMudar: () => atualizouDeFora(),
      aoConexao: (ok) => mostrarConexao(ok),
    })
    : window.Dados.criarAgenda({ storage: armazenamento() });
  agenda.iniciar();

  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const NOME_STATUS = {
    AGENDADO: 'Agendado', CHEGOU: 'Chegou', EM_ATENDIMENTO: 'Em atendimento',
    FINALIZADO: 'Finalizado', FALTOU: 'Faltou', ATRASADO: 'Atrasado',
  };
  const STATUS_CURTO = { ...NOME_STATUS, EM_ATENDIMENTO: 'Atendendo' };
  const NOME_FORMA = { PIX: 'Pix', DINHEIRO: 'Dinheiro', DEBITO: 'Débito', CREDITO: 'Crédito' };
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  const app = document.getElementById('app');
  const painel = document.getElementById('painel');
  const painelCorpo = document.getElementById('painel-corpo');
  const painelTitulo = document.getElementById('painel-titulo');
  const aviso = document.getElementById('aviso');

  const est = {
    // Link fixo de cada pessoa: a página define window.USUARIO_FIXO e o app já entra como ela.
    usuarioId: window.USUARIO_FIXO || pref('usuario'),
    data: diaInicial(),
    soMinha: pref('soMinha') === '1',
    rolouParaAgora: false,
    painelAtual: null, // { tipo, id } para atualizar quando outro aparelho mudar algo
  };

  /* ---------- utilidades ---------- */

  function armazenamento() {
    try { const s = window.localStorage; s.getItem('teste'); return s; } catch (e) { return null; }
  }
  function pref(k) { try { return localStorage.getItem('agenda-pref-' + k); } catch (e) { return null; } }
  function salvarPref(k, v) { try { localStorage.setItem('agenda-pref-' + k, v); } catch (e) { /* ignore */ } }

  function esc(t) {
    return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function hojeStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function agoraMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function diaInicial() { const h = hojeStr(); return R.diaAberto(h) ? h : R.somarDias(h, 1); }

  function dataLonga(data) {
    const [a, m, d] = data.split('-').map(Number);
    return { dia: DIAS[R.diaDaSemana(data)], resto: `${d} de ${MESES[m - 1]}${a !== new Date().getFullYear() ? ' de ' + a : ''}` };
  }
  function dataCurta(data) { return data.split('-').reverse().slice(0, 2).join('/'); }
  function duracaoTexto(min) {
    const h = Math.floor(min / 60), m = min % 60;
    return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m} min`;
  }
  function quando(iso) {
    const d = new Date(iso);
    if (!iso || Number.isNaN(d.getTime())) return '';
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} às ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  function lerValor(t) {
    const limpo = String(t || '').replace(/[^\d,.-]/g, '');
    if (!limpo) return NaN;
    const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
    return Math.round(parseFloat(normal) * 100) / 100;
  }

  function usuario() {
    try { return est.usuarioId ? agenda.usuario(est.usuarioId) : null; } catch (e) { return null; } // nuvem ainda carregando
  }
  function prof(id) { return agenda.profissionais().find((p) => p.id === id); }
  function sala(id) { return agenda.salas().find((s) => s.id === id); }

  function mostrarAviso(texto) {
    aviso.hidden = true;
    void aviso.offsetWidth; // reinicia a animação de entrada
    aviso.textContent = texto;
    aviso.hidden = false;
    clearTimeout(mostrarAviso.t);
    mostrarAviso.t = setTimeout(() => { aviso.hidden = true; }, 2600);
  }

  const movimentoReduzido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ENTRA = 'cubic-bezier(.2, .8, .3, 1)';
  function vibrar() { try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) { /* iPhone ignora */ } }
  function iniciais(nome) {
    return nome.replace(/^(Dra?\.)\s*/i, '').replace(/\(.*\)/, '').trim().split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  }
  const ICONE = {
    calendario: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    bloquear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/></svg>',
    equipe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14c2.3.2 4 1.7 4.5 4.5"/></svg>',
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  };
  const DIA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  /* ---------- entrada ---------- */

  // Login sem e-mail: escolhe o nome e digita a senha.
  let loginEscolhido = null;
  const OLHO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const OLHO_FECHADO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.5 4.5-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  function telaLogin({ primeiraVez, mensagem }) {
    const equipe = agenda.equipe();
    app.innerHTML = `
      <section class="entrada">
        <div class="entrada-topo gutter"><div class="interno">
          <h1>${primeiraVez ? 'Primeiro acesso' : 'Quem é você?'}</h1>
          <p>${primeiraVez ? 'Escolhe o seu nome, digita o código da clínica e cria a sua senha.' : 'Toca no seu nome e digita a senha. Depois disso, o aparelho fica conectado.'}</p>
        </div></div>
        <div class="gutter"><form id="form-login" class="login" novalidate>
          <div class="lista-usuarios">
            ${equipe.map((x) => `<button type="button" data-escolher="${x.id}" aria-pressed="${x.id === loginEscolhido}">
              <span class="avatar">${esc(iniciais(x.nome))}</span><strong>${esc(x.nome)}</strong></button>`).join('')}
          </div>
          ${primeiraVez ? '<label class="campo"><span>Código da clínica</span><input id="l-codigo" autocomplete="off" autocapitalize="off"></label>' : ''}
          <label class="campo"><span>${primeiraVez ? 'Crie uma senha (mínimo 6)' : 'Senha'}</span><span class="senha-caixa"><input id="l-senha" type="password" autocomplete="${primeiraVez ? 'new-password' : 'current-password'}" autocapitalize="off" autocorrect="off" spellcheck="false"><button type="button" class="ver-senha" data-ver-senha aria-label="Mostrar senha" aria-pressed="false">${OLHO}</button></span></label>
          ${primeiraVez ? '<label class="campo"><span>Repita a senha</span><input id="l-senha2" type="password" autocomplete="new-password"></label>' : ''}
          <div id="l-erro" class="situacao erro"${mensagem ? '' : ' hidden'}>${esc(mensagem || '')}</div>
          <button class="btn primario" type="submit">${primeiraVez ? 'Criar senha e entrar' : 'Entrar'}</button>
        </form></div>
      </section>`;
    const form = document.getElementById('form-login');
    form.addEventListener('click', (e) => {
      const ver = e.target.closest('[data-ver-senha]');
      if (ver) {
        const campo = form.querySelector('#l-senha');
        const mostrar = campo.type === 'password';
        campo.type = mostrar ? 'text' : 'password';
        ver.setAttribute('aria-pressed', String(mostrar));
        ver.setAttribute('aria-label', mostrar ? 'Esconder senha' : 'Mostrar senha');
        ver.innerHTML = mostrar ? OLHO_FECHADO : OLHO;
        return;
      }
      const b = e.target.closest('[data-escolher]');
      if (!b) return;
      loginEscolhido = b.dataset.escolher;
      form.querySelectorAll('[data-escolher]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      (form.querySelector('#l-codigo') || form.querySelector('#l-senha')).focus();
    });
    // Tocar no olho não tira o foco do campo (o teclado continua aberto).
    form.querySelector('[data-ver-senha]').addEventListener('pointerdown', (e) => e.preventDefault());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const senha = form.querySelector('#l-senha').value;
      const botao = form.querySelector('button[type=submit]');
      try {
        if (!loginEscolhido) throw new Error('Toca no seu nome primeiro.');
        if (primeiraVez && senha !== form.querySelector('#l-senha2').value) throw new Error('As duas senhas não estão iguais.');
        botao.disabled = true; botao.textContent = 'Entrando…';
        if (primeiraVez) await agenda.criarConta(loginEscolhido, form.querySelector('#l-codigo').value, senha);
        else await agenda.entrar(loginEscolhido, senha);
        await iniciarNuvem();
      } catch (err) {
        // Não redesenha a tela: no iPhone, trocar o campo com o teclado aberto trava o teclado.
        const erro = form.querySelector('#l-erro');
        erro.textContent = err.message; erro.hidden = false;
        botao.disabled = false; botao.textContent = primeiraVez ? 'Criar senha e entrar' : 'Entrar';
        const campo = form.querySelector('#l-senha');
        if (loginEscolhido) { campo.select(); campo.focus(); }
      }
    });
  }
  function renderLogin(mensagem) { telaLogin({ primeiraVez: false, mensagem }); }

  function renderCarregando() {
    app.innerHTML = '<div class="carregando" role="status"><span class="girando" aria-hidden="true"></span>Abrindo a agenda…</div>';
  }

  async function iniciarNuvem() {
    renderCarregando();
    try {
      const eu = await agenda.carregar();
      if (!eu) return renderLogin();
      est.usuarioId = eu.id;
      est.rolouParaAgora = false;
      renderAgenda();
    } catch (err) {
      renderLogin(err.message);
    }
  }

  function mostrarConexao(ok) {
    let faixa = document.getElementById('sem-conexao');
    if (ok) { if (faixa) faixa.hidden = true; return; }
    if (!faixa) {
      faixa = document.createElement('div');
      faixa.id = 'sem-conexao'; faixa.className = 'sem-conexao'; faixa.setAttribute('role', 'status');
      faixa.textContent = 'Sem conexão. A agenda pode estar desatualizada; espera voltar pra marcar.';
      document.body.appendChild(faixa);
    }
    faixa.hidden = false;
  }

  function renderEntrada() {
    if (NUVEM) return renderLogin();
    const us = agenda.usuarios();
    app.innerHTML = `
      <section class="entrada">
        <div class="entrada-topo gutter"><div class="interno">
          <h1>Quem está usando a agenda?</h1>
          <p>Protótipo sem senha. No sistema real, cada pessoa entra com o próprio login.</p>
        </div></div>
        <div class="gutter"><div class="lista-usuarios">
          ${us.map((u) => {
            const p = u.profissionalId ? prof(u.profissionalId) : null;
            return `<button data-acao="entrar" data-id="${u.id}">
              <span class="avatar" style="--cor:${p ? p.cor : 'var(--acento)'}">${esc(iniciais(u.nome))}</span>
              <strong>${esc(u.nome)}</strong>
              <small>${u.papel === 'RECEPCAO' ? 'vê e altera tudo' : 'dentista'}</small>
            </button>`;
          }).join('')}
        </div></div>
      </section>`;
  }

  /* ---------- folha do dia ---------- */

  // "hoje", "amanhã", "sexta" (na mesma semana) ou "sexta, 11/12": jeito de falar da recepção.
  function quandoDia(data) {
    const hoje = hojeStr();
    if (data === hoje) return 'hoje';
    if (data === R.somarDias(hoje, 1)) return 'amanhã';
    const dia = DIAS[R.diaDaSemana(data)].toLowerCase();
    const curto = dia.replace('-feira', '');
    const dist = Math.round((new Date(data + 'T12:00') - new Date(hoje + 'T12:00')) / 864e5);
    return dist > 0 && dist < 7 ? curto : `${curto}, ${data.slice(8)}/${data.slice(5, 7)}`;
  }
  function inicioDaSemana(data) { return R.somarDias(data, -((R.diaDaSemana(data) + 6) % 7)); } // segunda-feira

  function renderAgenda() {
    const u = usuario();
    if (!u) return renderEntrada();
    const salas = agenda.salas();
    const [ano, mes, diaNum] = est.data.split('-').map(Number);
    const hoje = hojeStr();
    const ehHoje = est.data === hoje;
    const aberto = R.diaAberto(est.data);
    const feriado = R.feriado(est.data);
    const bloqueios = agenda.bloqueiosDoDia(est.data);
    const meuProf = u.profissionalId ? prof(u.profissionalId) : null;
    const agora = { data: hoje, min: agoraMin() };
    const doDia = agenda.consultasDoDia(est.data);
    const exibidos = doDia.map((c) => R.statusExibido(c, agora));
    const conta = (s) => exibidos.filter((x) => x === s).length;
    // Duas linhas fixas: esta semana e, embaixo, a próxima. Quando a semana vira, a de baixo sobe
    // e a seguinte aparece embaixo (sempre ancorado no dia de hoje). Se a pessoa abrir uma data
    // fora dessas duas semanas, mostra a semana dela e a seguinte.
    const segHoje = inicioDaSemana(hoje);
    const fora = est.data < segHoje || est.data >= R.somarDias(segHoje, 14);
    const base = fora ? inicioDaSemana(est.data) : segHoje;
    const linhasSemana = [0, 1].map((k) => Array.from({ length: 7 }, (_, i) => R.somarDias(base, k * 7 + i)));
    const nomeLinha = (k) => fora ? (k ? 'Semana seguinte' : 'Semana escolhida') : (k ? 'Próxima semana' : 'Esta semana');

    app.innerHTML = `
      <header class="topo gutter">
        <div class="topo-linha">
          <button class="botao-usuario" data-acao="menu" aria-label="Menu de ${esc(u.nome)}">
            <span class="avatar">${esc(iniciais(u.nome))}</span>
            <span><small>Agenda da clínica</small><strong>${esc(u.nome)}</strong></span>
          </button>
          <div class="topo-acoes">
            <button class="redondo" data-acao="bloquear" aria-label="Bloquear período" title="Bloquear período">${ICONE.bloquear}</button>
            ${R.podeGerenciarEquipe(u) ? `<button class="redondo" data-acao="equipe" aria-label="Equipe" title="Equipe">${ICONE.equipe}</button>` : ''}
            <label class="redondo" title="Escolher data">${ICONE.calendario}<input type="date" id="escolher-dia" value="${est.data}" aria-label="Escolher data"></label>
          </div>
        </div>
        <div class="data-grande">
          <span class="numero" id="numero-dia">${String(diaNum).padStart(2, '0')}</span>
          <span class="dia-mes"><strong>${DIAS[R.diaDaSemana(est.data)]}</strong><span>${MESES[mes - 1]}${ano !== new Date().getFullYear() ? ' ' + ano : ''}${ehHoje ? ' · hoje' : ''}</span></span>
          ${ehHoje ? '' : '<button class="voltar-hoje" data-acao="hoje">Hoje</button>'}
        </div>
        <div class="resumo">
          ${aberto ? `<span class="chip">${doDia.length} ${doDia.length === 1 ? 'consulta' : 'consultas'}</span>` : '<span class="chip">Clínica fechada</span>'}
          ${conta('EM_ATENDIMENTO') ? `<span class="chip"><i></i>${conta('EM_ATENDIMENTO')} atendendo</span>` : ''}
          ${conta('CHEGOU') ? `<span class="chip"><i style="background:#ffd27a"></i>${conta('CHEGOU')} aguardando</span>` : ''}
          ${conta('ATRASADO') ? `<span class="chip alerta"><i></i>${conta('ATRASADO')} ${conta('ATRASADO') === 1 ? 'atrasado' : 'atrasados'}</span>` : ''}
        </div>
        <div class="semanas" id="semana" role="group" aria-label="Esta semana e a próxima">
          ${linhasSemana.map((linha, k) => `<span class="semana-rotulo">${nomeLinha(k)}</span>
          <div class="semana${k ? ' segunda' : ''}">
          ${linha.map((d) => {
            const n = R.diaAberto(d) ? agenda.consultasDoDia(d).length : 0;
            const pontos = !n ? 0 : n < 6 ? 1 : n < 11 ? 2 : 3;
            const dn = Number(d.slice(8));
            const rotulo = k ? '' : DIA_CURTO[R.diaDaSemana(d)];
            return `<button class="dia${d === hoje ? ' hoje' : ''}${d < hoje ? ' passou' : ''}${R.diaAberto(d) ? '' : ' fechado'}" data-acao="ir-dia" data-data="${d}" aria-pressed="${d === est.data}"
                aria-label="${DIAS[R.diaDaSemana(d)]}, ${dn}${R.diaAberto(d) ? `, ${n} consultas` : ', fechado'}">
              ${rotulo ? `<small>${rotulo}</small>` : ''}<b>${dn}</b><span class="pontos">${'<i></i>'.repeat(pontos)}</span></button>`;
          }).join('')}
          </div>`).join('')}
        </div>
      </header>
      <main class="gutter">
        ${meuProf ? `<div class="barra"><div class="abas" role="group" aria-label="Filtro">
          <button data-acao="filtro" data-v="0" aria-pressed="${!est.soMinha}">Salas</button>
          <button data-acao="filtro" data-v="1" aria-pressed="${est.soMinha}">Minha agenda</button>
        </div></div>` : ''}
        ${(feriado || bloqueios.length) ? `<div class="faixas">
          ${feriado ? `<div class="faixa feriado"><strong>Feriado:</strong> ${esc(feriado)}. A agenda continua aberta.</div>` : ''}
          ${bloqueios.map((b) => {
            const p = prof(b.profissionalId);
            return `<button class="faixa ausencia" data-acao="ver-bloqueio" data-id="${b.id}">
              <span class="bolinha" style="--cor:${p.cor}"></span>
              <span><strong>${esc(p.nome)}</strong> ausente <span class="num">${R.hhmm(b.inicio)}–${R.hhmm(b.fim)}</span> · ${esc(b.motivo)}</span>
              <span class="seta" aria-hidden="true">›</span>
            </button>`;
          }).join('')}
        </div>` : ''}
        <div class="grade-area" id="grade-area">
          ${aberto ? `<div class="cab-salas" aria-hidden="true">
            <div></div>
            ${salas.map((s) => `<div>${esc(s.nome)}</div>`).join('')}
          </div>${grade(u, salas, ehHoje)}` : '<div class="fechado-msg"><strong>Domingo</strong><span>A clínica não abre aos domingos.</span></div>'}
        </div>
      </main>
      ${aberto ? `<button class="fab" data-acao="nova" aria-label="Marcar consulta">${ICONE.mais}</button>` : ''}`;

    if (est.destacar) {
      const novo = app.querySelector(`.cartao[data-id="${est.destacar}"]`);
      est.destacar = null;
      if (novo && !movimentoReduzido()) {
        novo.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'scale(1)' }], { duration: 340, easing: ENTRA });
      }
    }
    // Dinamismo: ao trocar de dia, os cartões entram em cascata (só transform/opacity, leve no Android).
    if (est.cascata && !movimentoReduzido()) {
      app.querySelectorAll('.grade .cartao').forEach((el, i) => el.animate(
        [{ opacity: 0, transform: 'translateY(10px) scale(.96)' }, { opacity: 1, transform: 'none' }],
        { duration: 300, delay: Math.min(i, 14) * 22, easing: ENTRA, fill: 'backwards' }));
    }
    est.cascata = false;
    if (ehHoje && aberto && !est.rolouParaAgora) {
      est.rolouParaAgora = true;
      const linha = app.querySelector('.agora');
      if (linha) requestAnimationFrame(() => linha.scrollIntoView({ block: 'center' }));
    }
  }

  function grade(u, salas, ehHoje) {
    const consultas = agenda.consultasDoDia(est.data);
    const horas = R.horarios();
    const agora = { data: hojeStr(), min: agoraMin() };
    // Rótulo só nas horas cheias e nas meias; :15 e :45 ficam sem texto.
    let html = horas.map((m, i) => (m % 30 ? '' : `<div class="hora${m % 60 ? ' meia' : ''}" style="grid-row:${i + 1}">${m % 60 ? ':30' : R.hhmm(m)}</div>`)).join('');
    // Cada sala é uma "pista" própria, para as colunas não se misturarem.
    html += salas.map((s, c) => `<div class="pista${c % 2 ? ' alt' : ''}" style="grid-column:${c + 2};grid-row:1 / span ${horas.length}" aria-hidden="true"></div>`).join('');

    salas.forEach((s, c) => {
      const ocupado = new Array(horas.length).fill(false);
      for (const con of consultas.filter((x) => x.salaId === s.id)) {
        const linha = (con.inicio - R.ABRE) / R.PASSO;
        const span = (con.fim - con.inicio) / R.PASSO;
        const dur = con.fim - con.inicio;
        for (let i = linha; i < linha + span; i++) ocupado[i] = true;
        const p = prof(con.profissionalId);
        const st = R.statusExibido(con, agora);
        const apagado = est.soMinha && u.profissionalId && con.profissionalId !== u.profissionalId;
        html += `<button class="cartao st-${st}${dur < 15 ? ' curto mini fino' : dur < 30 ? ' curto mini' : dur < 45 ? ' meio' : ''}${apagado ? ' apagado' : ''}"
            style="grid-row:${linha + 1} / span ${span};grid-column:${c + 2};--cor:${p.cor}"
            data-acao="ver" data-id="${con.id}"
            aria-label="${esc(`${con.paciente}, ${p.nome}, ${R.hhmm(con.inicio)} às ${R.hhmm(con.fim)}, ${s.nome}, ${NOME_STATUS[st]}`)}">
          <span class="c-pac">${esc(con.paciente)}</span>
          <span class="c-prof">${esc(p.curto)}</span>
          ${st === 'ATRASADO' ? '<span class="c-alerta">Atrasado</span>' : `<span class="c-hora">${R.hhmm(con.inicio)}–${R.hhmm(con.fim)}</span>`}
          <span class="c-ponto"></span>
        </button>`;
      }
      // Um botão por bloco de 15 min (alvo de toque grande); se parte do bloco está ocupada, o botão cobre só o pedaço livre.
      const porBloco = 15 / R.PASSO;
      for (let b = 0; b < horas.length; b += porBloco) {
        let i = b;
        while (i < b + porBloco) {
          if (ocupado[i]) { i++; continue; }
          let fimLivre = i;
          while (fimLivre < b + porBloco && !ocupado[fimLivre]) fimLivre++;
          const m = horas[i];
          html += `<button class="vazio" style="grid-row:${i + 1} / span ${fimLivre - i};grid-column:${c + 2}" data-acao="nova" data-sala="${s.id}" data-min="${m}" aria-label="Marcar na ${esc(s.nome)} às ${R.hhmm(m)}"><span>+ ${R.hhmm(m)}</span></button>`;
          i = fimLivre;
        }
      }
    });

    if (ehHoje) {
      const min = agoraMin();
      if (min >= R.ABRE && min <= R.FECHA) html += `<div class="agora" style="--pos:${((min - R.ABRE) / R.PASSO).toFixed(3)}" aria-hidden="true"><span>${R.hhmm(min)}</span></div>`;
    }
    return `<div class="grade" style="grid-template-rows:repeat(${horas.length}, var(--linha))">${html}</div>`;
  }

  /* Troca de dia com a grade deslizando para o lado do dia escolhido. */
  function irPara(novaData) {
    if (!novaData || novaData === est.data) return;
    const dir = novaData > est.data ? 1 : -1;
    const area = document.getElementById('grade-area');
    const num = document.getElementById('numero-dia');
    const aplicar = () => {
      est.data = novaData;
      est.cascata = true;
      renderAgenda();
      if (movimentoReduzido()) return;
      const a2 = document.getElementById('grade-area'), n2 = document.getElementById('numero-dia');
      if (a2) a2.animate([{ opacity: 0, transform: `translateX(${32 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: ENTRA });
      if (n2) n2.animate([{ opacity: 0, transform: `translateY(${12 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: ENTRA });
    };
    if (movimentoReduzido() || !area || !area.animate) return aplicar();
    if (num) num.animate([{ opacity: 1 }, { opacity: 0, transform: `translateY(${-12 * dir}px)` }], { duration: 110, easing: 'ease-in', fill: 'forwards' });
    area.animate([{ opacity: 1 }, { opacity: 0, transform: `translateX(${-32 * dir}px)` }], { duration: 120, easing: 'ease-in', fill: 'forwards' }).onfinish = aplicar;
  }
  function diaVizinho(n) {
    let d = R.somarDias(est.data, n);
    if (!R.diaAberto(d)) d = R.somarDias(d, n); // pula o domingo
    return d;
  }

  /* ---------- painel (folha que sobe) ---------- */

  const caixa = painel.querySelector('.painel-caixa');
  let historicoEmpurrado = false;

  function abrirPainel(titulo, html, atual, opcoes) {
    const o = opcoes || {};
    painelTitulo.innerHTML = o.tituloHtml || esc(titulo);
    painelCorpo.innerHTML = html;
    const jaAberto = !painel.hidden && painel.classList.contains('aberto');
    painel.hidden = false;
    est.painelAtual = atual || null;
    document.body.style.overflow = 'hidden';
    if (!jaAberto) {
      reencaixar(); // garante que a folha abre colada no fim da tela
      caixa.scrollTop = 0;
      requestAnimationFrame(() => requestAnimationFrame(() => painel.classList.add('aberto')));
      // Android: o botão/gesto voltar fecha a folha em vez de sair do app
      try { history.pushState({ painel: true }, ''); historicoEmpurrado = true; } catch (e) { historicoEmpurrado = false; }
    }
    const foco = painelCorpo.querySelector('[autofocus]');
    if (foco && window.matchMedia('(min-width: 720px)').matches) foco.focus();
  }

  function fecharPainel(veioDoVoltar) {
    if (painel.hidden) return;
    painel.classList.remove('aberto');
    caixa.style.transform = '';
    est.painelAtual = null;
    document.body.style.overflow = '';
    const fim = () => { if (!painel.classList.contains('aberto')) { painel.hidden = true; painelCorpo.innerHTML = ''; } };
    if (movimentoReduzido()) fim(); else setTimeout(fim, 280);
    if (!veioDoVoltar && historicoEmpurrado) { historicoEmpurrado = false; try { history.back(); } catch (e) { /* ignore */ } }
  }

  // iPhone (app instalado): quando o teclado ou a roleta de horário fecha perto do fim da página,
  // o iOS deixa a tela deslocada e tudo que é fixo (a folha, o botão +) "sobe". Reencaixa sozinho.
  function digitando() {
    const el = document.activeElement;
    return !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
  }
  function reencaixar() {
    if (digitando()) return;
    const y = window.scrollY;
    window.scrollTo(0, Math.max(0, y - 1));
    window.scrollTo(0, y);
  }
  document.addEventListener('focusout', () => setTimeout(reencaixar, 150));
  if (window.visualViewport) {
    let altura = window.visualViewport.height;
    window.visualViewport.addEventListener('resize', () => {
      const nova = window.visualViewport.height;
      if (nova > altura + 40) setTimeout(reencaixar, 60); // o teclado acabou de fechar
      altura = nova;
    });
  }

  window.addEventListener('popstate', () => {
    if (historicoEmpurrado) { historicoEmpurrado = false; fecharPainel(true); }
  });

  // Arrastar a folha para baixo pela alça ou pelo topo fecha.
  let arraste = null;
  painel.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.alca, .painel-topo') || e.target.closest('.fechar')) return;
    arraste = { y: e.clientY, dy: 0 };
    painel.classList.add('arrastando');
  });
  window.addEventListener('pointermove', (e) => {
    if (!arraste) return;
    arraste.dy = Math.max(0, e.clientY - arraste.y);
    caixa.style.transform = `translateY(${arraste.dy}px)`;
  });
  window.addEventListener('pointerup', () => {
    if (!arraste) return;
    const longe = arraste.dy > 90;
    arraste = null;
    painel.classList.remove('arrastando');
    caixa.style.transform = '';
    if (longe) fecharPainel();
  });

  // Deslizar a grade para o lado troca de dia.
  let gesto = null, ignorarClique = false;
  document.addEventListener('pointerdown', (e) => {
    if (!painel.hidden || !e.target.closest('#grade-area') || e.pointerType === 'mouse') { gesto = null; return; }
    gesto = { x: e.clientX, y: e.clientY, area: document.getElementById('grade-area'), seguindo: false };
  });
  // A grade acompanha o dedo enquanto se arrasta para o lado.
  document.addEventListener('pointermove', (e) => {
    if (!gesto || !gesto.area) return;
    const dx = e.clientX - gesto.x, dy = e.clientY - gesto.y;
    if (!gesto.seguindo && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.6) gesto.seguindo = true;
    if (gesto.seguindo && !movimentoReduzido()) {
      gesto.area.style.transform = `translateX(${dx * 0.45}px)`;
      gesto.area.style.opacity = String(1 - Math.min(Math.abs(dx) / 600, 0.35));
    }
  });
  function soltarGrade(area) {
    if (!area || !area.style.transform) return;
    const de = area.style.transform;
    area.style.transform = ''; area.style.opacity = '';
    if (area.animate) area.animate([{ transform: de }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.15,.35,1)' });
  }
  document.addEventListener('pointerup', (e) => {
    if (!gesto) return;
    const dx = e.clientX - gesto.x, dy = e.clientY - gesto.y;
    const area = gesto.area;
    gesto = null;
    if (!(Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6)) soltarGrade(area);
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      ignorarClique = true;
      setTimeout(() => { ignorarClique = false; }, 350);
      irPara(diaVizinho(dx < 0 ? 1 : -1));
    }
  });
  document.addEventListener('pointercancel', () => { if (gesto) soltarGrade(gesto.area); gesto = null; });

  /* ---------- marcar / editar ---------- */

  function opcoesHorario(selecionado, de, ate) {
    let h = '';
    for (let m = de; m <= ate; m += R.PASSO) h += `<option value="${m}"${m === selecionado ? ' selected' : ''}>${R.hhmm(m)}</option>`;
    return h;
  }

  function abrirFormConsulta({ id, salaId, inicio }) {
    const u = usuario();
    // Dentista logado: o app fala com ele como a secretária ("Marcado, Dr. Jackson!").
    // Recepção logada: o app fala como colega de balcão, sem "pra mim".
    const eu = u.profissionalId ? prof(u.profissionalId) : null;
    const falaPara = (msg) => {
      if (!eu || !msg) return msg;
      const n = eu.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return msg
        .replace(new RegExp(`Quem marcou: ${n}\\.`, 'g'), 'Quem marcou: você.')
        .replace(new RegExp(`^${n} vai estar atendendo`), 'Você vai estar atendendo')
        .replace(new RegExp(`^${n} não vai estar aqui`), 'Você não vai estar aqui')
        .replace(new RegExp(` com ${n}\\.`, 'g'), ' com você.');
    };
    const atual = id ? agenda.consulta(id) : null;
    const profs = agenda.profissionais().filter((p) => (atual && p.id === atual.profissionalId) || R.podeMarcarPara(u, p));

    let profId = atual ? atual.profissionalId : null;
    if (!profId && u.profissionalId) profId = u.profissionalId;
    if (!profId && salaId) {
      const daSala = profs.find((p) => p.salaPreferencialId === salaId);
      profId = daSala ? daSala.id : null;
    }

    const c = atual || {
      paciente: '', profissionalId: profId, salaId: salaId || (profId && prof(profId).salaPreferencialId) || 's1',
      data: est.data, inicio: inicio || R.ABRE, fim: Math.min((inicio || R.ABRE) + 60, R.FECHA), procedimento: '',
    };
    const pg = atual ? agenda.pagamento(u, atual.id) : [];
    const duracoes = [];
    for (let d = 5; d <= 360; d += d < 60 ? 5 : 15) duracoes.push(d); // 5 em 5 até 1h, depois de 15 em 15

    abrirPainel(atual ? 'Mudar a consulta' : (eu ? `Quem vamos marcar, ${eu.nome}?` : 'Quem vamos marcar?'), `
      <form id="form-consulta" novalidate>
        <div style="display:grid;gap:.9rem">
          <label class="campo"><span>Qual o paciente?</span>
            <input id="f-paciente" value="${esc(c.paciente)}" placeholder="Ex.: Joãozinho" autocomplete="off" autofocus required>
          </label>
          ${profs.length === 1 ? `
          <div class="campo"><span>Com quem?</span>
            <div class="so-eu"><span class="bolinha" style="--cor:${profs[0].cor}"></span>${eu && profs[0].id === eu.id ? `Com você (${esc(profs[0].nome)})` : esc(profs[0].nome)}</div>
            <select id="f-prof" hidden><option value="${profs[0].id}" selected></option></select>
          </div>` : `
          <label class="campo"><span>Vai ser com quem?</span>
            <select id="f-prof" required>
              <option value="">Escolhe aí…</option>
              ${profs.map((p) => `<option value="${p.id}"${p.id === c.profissionalId ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}
            </select>
          </label>`}
          <div class="tres">
            <label class="campo"><span>Que dia?</span><input type="date" id="f-data" value="${c.data}"></label>
            <label class="campo"><span>Que horas?</span><select id="f-inicio">${opcoesHorario(c.inicio, R.ABRE, R.FECHA - R.PASSO)}</select></label>
            <label class="campo"><span>Demora quanto?</span><select id="f-duracao">
              ${duracoes.map((d) => `<option value="${d}"${d === c.fim - c.inicio ? ' selected' : ''}>${duracaoTexto(d)}</option>`).join('')}
            </select></label>
          </div>
          <fieldset class="campo" style="border:0;padding:0;margin:0">
            <legend class="rotulo-campo" style="margin-bottom:.3rem">Em qual sala?</legend>
            <div class="escolha-sala" id="f-salas">
              ${agenda.salas().map((s) => `<label data-sala="${s.id}">
                <input type="radio" name="f-sala" value="${s.id}"${s.id === c.salaId ? ' checked' : ''}>
                <strong>${esc(s.nome)}</strong><small>…</small>
              </label>`).join('')}
            </div>
          </fieldset>
          <div id="f-situacao" class="situacao" hidden></div>
          <label class="campo"><span>Vai fazer o quê? <span class="mudo" style="font-weight:400;text-transform:none;letter-spacing:0">(opcional)</span></span>
            <textarea id="f-proc" placeholder="Ex.: restauração no 26">${esc(c.procedimento)}</textarea>
          </label>
          <div id="f-pg-area"></div>
          <div id="f-erro" class="situacao erro" hidden></div>
          <div class="acoes">
            <button class="btn primario" type="submit">${atual ? 'Salva aí' : eu ? 'Marca pra mim' : 'Marcar'}</button>
            <button class="btn" type="button" data-acao="fechar">Deixa pra lá</button>
          </div>
        </div>
      </form>`, { tipo: 'form' });

    const form = document.getElementById('form-consulta');
    const f = (sel) => form.querySelector(sel);
    let salaManual = !!atual || !!salaId;
    let partesPg = (pg || []).map((p) => ({ ...p }));

    function rascunho() {
      const inicioSel = Number(f('#f-inicio').value);
      return {
        id: atual ? atual.id : '__novo__',
        paciente: f('#f-paciente').value,
        profissionalId: f('#f-prof').value,
        salaId: (form.querySelector('input[name="f-sala"]:checked') || {}).value,
        data: f('#f-data').value,
        inicio: inicioSel,
        fim: inicioSel + Number(f('#f-duracao').value),
        procedimento: f('#f-proc').value,
      };
    }

    function marcarSala(id) {
      const r = form.querySelector(`input[name="f-sala"][value="${id}"]`);
      if (r) r.checked = true;
    }

    function atualizarSituacao(origem) {
      const r = rascunho();
      const consultas = agenda.consultasDoDia(r.data);
      const p = prof(r.profissionalId);
      const box = f('#f-situacao');

      // ocupação de cada sala no horário escolhido
      agenda.salas().forEach((s) => {
        const lab = form.querySelector(`label[data-sala="${s.id}"]`);
        const livre = R.salaLivre(s.id, r, consultas);
        lab.classList.toggle('livre', livre);
        lab.classList.toggle('ocupada', !livre);
        let txt = 'tá livre';
        if (!livre) {
          const o = consultas.find((x) => x.id !== r.id && x.salaId === s.id && R.sobrepoe(x, r));
          txt = o ? `tem gente · ${eu && o.profissionalId === eu.id ? 'você' : prof(o.profissionalId).curto}` : 'tem gente';
        }
        lab.querySelector('small').textContent = txt;
      });

      // troca automática de sala enquanto a pessoa não escolheu uma
      let trocou = null;
      if (p && (origem === 'prof' || origem === 'hora' || origem === 'inicio') && R.diaAberto(r.data)) {
        const atualLivre = r.salaId && R.salaLivre(r.salaId, r, consultas);
        const pref = p.salaPreferencialId;
        if ((!salaManual && R.salaLivre(pref, r, consultas) && r.salaId !== pref) || !atualLivre) {
          const sug = R.sugerirSala(p, r, agenda.salas(), consultas);
          if (sug && sug !== r.salaId) {
            if (r.salaId && !atualLivre) trocou = `A ${sala(r.salaId).nome} tá ocupada nessa hora, então joguei pra ${sala(sug).nome}.`;
            marcarSala(sug);
          }
        }
      }

      const r2 = rascunho();
      if (!r2.profissionalId || !r2.salaId) { box.hidden = true; atualizarPagamento(); return; }
      const v = agenda.verificar(r2);
      box.hidden = false;
      if (v.erro) {
        box.className = 'situacao erro';
        box.innerHTML = esc(falaPara(v.erro));
      } else if (v.conflitos.length) {
        const sug = v.brutos.every((x) => x.tipo === 'sala') ? R.sugerirSala(prof(r2.profissionalId), r2, agenda.salas(), consultas) : null;
        box.className = 'situacao erro';
        box.innerHTML = `<strong>Ih, nesse horário não dá</strong><ul>${v.conflitos.map((m) => `<li>${esc(falaPara(m))}</li>`).join('')}</ul>
          ${sug ? `<button type="button" class="btn" data-usar-sala="${sug}">Bota na ${esc(sala(sug).nome)} então, que tá livre</button>` : '<span>Tenta outro horário ou fala com quem marcou.</span>'}`;
      } else {
        box.className = trocou ? 'situacao info' : 'situacao ok';
        box.textContent = trocou || `Fechado! ${r2.paciente.trim() ? r2.paciente.trim().split(' ')[0] + ' com ' : ''}${eu && r2.profissionalId === eu.id ? 'você' : prof(r2.profissionalId).nome}, ${quandoDia(r2.data)} às ${R.hhmm(r2.inicio)}. A ${sala(r2.salaId).nome} tá livre.`;
      }
      atualizarPagamento();
    }

    function atualizarPagamento() {
      const area = f('#f-pg-area');
      const pId = f('#f-prof').value;
      if (!pId) { area.innerHTML = ''; return; }
      const podeVer = R.podeVerPagamento(u, { profissionalId: pId, criadoPor: atual ? atual.criadoPor : u.id });
      if (!podeVer) {
        area.innerHTML = `<p class="nota">O pagamento fica visível só para a recepção e para ${esc(prof(pId).nome)}.</p>`;
        return;
      }
      if (area.dataset.montado === pId) return; // não redesenha enquanto digita
      area.dataset.montado = pId;
      desenharPagamento();
    }

    function desenharPagamento() {
      const area = f('#f-pg-area');
      const total = R.totalPagamento(partesPg.filter((p) => p.valor > 0));
      area.innerHTML = `<div class="pagamento">
        <span class="rotulo-campo">Pagamento <span class="mudo" style="text-transform:none;letter-spacing:0;font-weight:400">· só recepção e profissional veem</span></span>
        ${partesPg.map((p, i) => `<div class="parte" data-i="${i}">
          <select data-campo="forma" aria-label="Forma">${R.FORMAS.map((fm) => `<option value="${fm}"${fm === p.forma ? ' selected' : ''}>${NOME_FORMA[fm]}</option>`).join('')}</select>
          <input data-campo="valor" inputmode="decimal" placeholder="R$ 0,00" value="${p.valor ? String(p.valor).replace('.', ',') : ''}" aria-label="Valor">
          ${p.forma === 'CREDITO'
            ? `<select data-campo="parcelas" aria-label="Parcelas">${Array.from({ length: 24 }, (_, k) => k + 1).map((n) => `<option value="${n}"${n === (p.parcelas || 1) ? ' selected' : ''}>${n}x</option>`).join('')}</select>`
            : '<span></span>'}
          <button type="button" class="remover" data-remover="${i}" aria-label="Remover parte">✕</button>
        </div>`).join('')}
        <button type="button" class="btn link" data-adicionar-parte>+ ${partesPg.length ? 'Outra forma (ex.: entrada + cartão)' : 'Adicionar pagamento'}</button>
        ${partesPg.length ? `<div class="total"><span>Total</span><span id="f-total">${brl.format(total)}</span></div>` : ''}
      </div>`;
    }

    form.addEventListener('input', (e) => {
      const parte = e.target.closest('.parte');
      if (parte) {
        const i = Number(parte.dataset.i);
        const campo = e.target.dataset.campo;
        if (campo === 'valor') partesPg[i].valor = lerValor(e.target.value);
        const t = form.querySelector('#f-total');
        if (t) t.textContent = brl.format(R.totalPagamento(partesPg.filter((p) => p.valor > 0)));
        return;
      }
      if (e.target.name === 'f-sala') salaManual = true;
    });

    form.addEventListener('change', (e) => {
      const parte = e.target.closest('.parte');
      if (parte) {
        const i = Number(parte.dataset.i);
        const campo = e.target.dataset.campo;
        if (campo === 'forma') { partesPg[i].forma = e.target.value; if (e.target.value !== 'CREDITO') partesPg[i].parcelas = 1; desenharPagamento(); }
        if (campo === 'parcelas') partesPg[i].parcelas = Number(e.target.value);
        return;
      }
      if (e.target.id === 'f-prof') { f('#f-pg-area').dataset.montado = ''; atualizarSituacao('prof'); }
      else if (e.target.id === 'f-inicio' || e.target.id === 'f-duracao' || e.target.id === 'f-data') atualizarSituacao('hora');
      else if (e.target.name === 'f-sala') { salaManual = true; atualizarSituacao('sala'); }
    });

    form.addEventListener('click', (e) => {
      const usar = e.target.closest('[data-usar-sala]');
      if (usar) { marcarSala(usar.dataset.usarSala); salaManual = true; atualizarSituacao('sala'); return; }
      if (e.target.closest('[data-adicionar-parte]')) {
        partesPg.push({ forma: partesPg.length ? 'CREDITO' : 'PIX', valor: NaN, parcelas: 1 });
        desenharPagamento();
        const inputs = form.querySelectorAll('.parte input[data-campo="valor"]');
        if (inputs.length) inputs[inputs.length - 1].focus();
        return;
      }
      const rem = e.target.closest('[data-remover]');
      if (rem) { partesPg.splice(Number(rem.dataset.remover), 1); desenharPagamento(); }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = rascunho();
      const erro = f('#f-erro');
      erro.hidden = true;
      const dados = { ...r, id: atual ? atual.id : undefined, versao: atual ? atual.versao : undefined };
      const podeVer = r.profissionalId && R.podeVerPagamento(u, { profissionalId: r.profissionalId });
      if (podeVer) {
        dados.pagamento = partesPg.filter((p) => p.valor > 0); // linhas sem valor são ignoradas
      }
      try {
        const botao = form.querySelector('button[type=submit]');
        botao.disabled = true;
        let salva;
        try { salva = await agenda.salvarConsulta(u, dados); } finally { botao.disabled = false; }
        fecharPainel();
        est.data = salva.data;
        est.destacar = salva.id;
        vibrar();
        renderAgenda();
        mostrarAviso(atual ? (eu ? `Pronto, ${eu.nome}, já mudei.` : 'Pronto, já mudei.') : `${eu ? `Marcado, ${eu.nome}!` : 'Marcado!'} ${salva.paciente}, ${quandoDia(salva.data)} às ${R.hhmm(salva.inicio)} na ${sala(salva.salaId).nome}.`);
      } catch (err) {
        erro.hidden = false;
        const lista = err.detalhes && err.detalhes.conflitos;
        erro.innerHTML = `<strong>${esc(falaPara(err.message))}</strong>${lista ? `<ul>${lista.map((m) => `<li>${esc(falaPara(m))}</li>`).join('')}</ul>` : ''}`;
        erro.scrollIntoView({ block: 'nearest' });
        atualizarSituacao('erro');
      }
    });

    atualizarSituacao(atual ? 'abrir' : 'prof');
  }

  /* ---------- detalhe ---------- */

  function abrirDetalhe(id, confirmando) {
    const u = usuario();
    const c = agenda.consulta(id);
    if (!c || c.status === 'DESMARCADO') { fecharPainel(); mostrarAviso('Opa, essa consulta acabou de ser desmarcada.'); return; }
    const p = prof(c.profissionalId);
    const st = R.statusExibido(c, { data: hojeStr(), min: agoraMin() });
    const pode = R.podeEditar(u, c);
    const pg = agenda.pagamento(u, c.id);
    const hist = agenda.historico(c.id);
    const criador = agenda.nomeUsuario(c.criadoPor);

    abrirPainel(c.paciente, `
      <h2 class="det-nome">${esc(c.paciente)}</h2>
      <div class="det-sub"><span class="etiqueta"><span class="bolinha" style="--cor:${p.cor}"></span>${esc(p.nome)}</span><span>·</span><span>${esc(sala(c.salaId).nome)}</span><span>·</span><span>${dataLonga(c.data).dia}, ${dataCurta(c.data)}</span></div>
      <div class="det-tempo">
        <div><small>Início</small><strong>${R.hhmm(c.inicio)}</strong></div>
        <span class="dur">${duracaoTexto(c.fim - c.inicio)}</span>
        <div><small>Fim</small><strong>${R.hhmm(c.fim)}</strong></div>
      </div>
      <div class="ficha">
        <div class="linha"><span>Procedimento</span><span>${c.procedimento ? esc(c.procedimento) : '<span class="mudo">Não informado</span>'}</span></div>
        <div class="linha"><span>Status</span><span class="etiqueta" style="color:${st === 'ATRASADO' ? 'var(--perigo)' : 'inherit'}">${NOME_STATUS[st]}</span></div>
        <div class="linha"><span>Marcado por</span><span>${esc(criador)}${quando(c.criadoEm) ? ` · ${quando(c.criadoEm)}` : ''}</span></div>
      </div>

      ${pg ? `<div class="pagamento">
        <span class="rotulo-campo">Pagamento</span>
        ${pg.length ? pg.map((x) => `<div class="total" style="font-weight:400"><span>${NOME_FORMA[x.forma]}${x.forma === 'CREDITO' ? ` em ${x.parcelas}x` : ''}</span><span>${brl.format(x.valor)}</span></div>`).join('')
          + `<div class="total"><span>Total</span><span>${brl.format(R.totalPagamento(pg))}</span></div>`
          : '<span class="mudo">Nada registrado.</span>'}
      </div>` : ''}

      ${pode ? `
        <div style="display:grid;gap:.4rem">
          <span class="rotulo-campo">Atualizar status</span>
          <div class="status-botoes">
            ${['CHEGOU', 'EM_ATENDIMENTO', 'FINALIZADO', 'FALTOU'].map((s) => `<button data-acao="status" data-id="${c.id}" data-status="${s}" aria-pressed="${c.status === s}">${NOME_STATUS[s]}</button>`).join('')}
          </div>
          ${c.status !== 'AGENDADO' ? `<button class="btn link" style="justify-self:start" data-acao="status" data-id="${c.id}" data-status="AGENDADO">Voltar para agendado</button>` : ''}
        </div>
        ${confirmando ? `<div class="confirmar">
          <strong>Desmarcar ${esc(c.paciente)} às ${R.hhmm(c.inicio)}?</strong>
          <span class="nota" style="color:inherit">O horário fica livre para outra pessoa.</span>
          <div class="acoes">
            <button class="btn perigo cheio" data-acao="desmarcar-sim" data-id="${c.id}">Sim, desmarcar</button>
            <button class="btn" data-acao="ver" data-id="${c.id}">Voltar</button>
          </div>
        </div>` : `<div class="acoes">
          <button class="btn primario" data-acao="editar" data-id="${c.id}">Alterar / remarcar</button>
          <button class="btn perigo" data-acao="desmarcar" data-id="${c.id}">Desmarcar</button>
        </div>`}`
      : `<p class="nota">Você só está vendo. Quem mexe nessa consulta é a recepção ou ${esc(p.nome)}.</p>`}

      <details>
        <summary>Histórico (${hist.length})</summary>
        <ol class="historico">${hist.map((h) => `<li><strong>${esc(h.usuario)}</strong>: ${esc(h.acao)} <span class="mudo">· ${quando(h.quando)}</span></li>`).join('')}</ol>
      </details>`, { tipo: 'consulta', id }, { tituloHtml: `<span class="pilula-hora">${R.hhmm(c.inicio)} – ${R.hhmm(c.fim)}</span>` });
  }

  /* ---------- bloqueio ---------- */

  function abrirFormBloqueio() {
    const u = usuario();
    const profs = agenda.profissionais().filter((p) => p.ativo && R.podeBloquear(u, p.id));
    abrirPainel('Bloquear período', `
      <form id="form-bloqueio" novalidate style="display:grid;gap:.9rem">
        <p class="nota">Ninguém consegue marcar paciente para o profissional nesse período.</p>
        <label class="campo"><span>${profs.length === 1 ? 'Sua agenda' : 'Bloquear a agenda de quem?'}</span>
          <select id="b-prof"${profs.length === 1 ? ' disabled' : ''}>
            ${profs.map((p) => `<option value="${p.id}"${p.id === u.profissionalId ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}
          </select>
        </label>
        <label class="campo"><span>Que dia?</span><input type="date" id="b-data" value="${est.data}"></label>
        <label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" id="b-inteiro"> Dia inteiro</label>
        <div class="duas" id="b-horas">
          <label class="campo"><span>De</span><select id="b-inicio">${opcoesHorario(14 * 60, R.ABRE, R.FECHA - R.PASSO)}</select></label>
          <label class="campo"><span>Até</span><select id="b-fim">${opcoesHorario(18 * 60, R.ABRE + R.PASSO, R.FECHA)}</select></label>
        </div>
        <label class="campo"><span>Motivo</span>
          <input id="b-motivo" list="b-motivos" placeholder="Curso, folga…">
          <datalist id="b-motivos"><option value="Curso"><option value="Folga"><option value="Consulta médica"><option value="Ausência"></datalist>
        </label>
        <div id="b-erro" class="situacao erro" hidden></div>
        <div class="acoes">
          <button class="btn primario" type="submit">Bloquear</button>
          <button class="btn" type="button" data-acao="fechar">Cancelar</button>
        </div>
      </form>`, { tipo: 'form' });

    const form = document.getElementById('form-bloqueio');
    form.querySelector('#b-inteiro').addEventListener('change', (e) => { form.querySelector('#b-horas').hidden = e.target.checked; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inteiro = form.querySelector('#b-inteiro').checked;
      const dados = {
        profissionalId: form.querySelector('#b-prof').value,
        data: form.querySelector('#b-data').value,
        inicio: inteiro ? R.ABRE : Number(form.querySelector('#b-inicio').value),
        fim: inteiro ? R.FECHA : Number(form.querySelector('#b-fim').value),
        motivo: form.querySelector('#b-motivo').value,
      };
      try {
        await agenda.criarBloqueio(u, dados);
        fecharPainel();
        est.data = dados.data;
        renderAgenda();
        mostrarAviso('Pronto, agenda bloqueada nesse período.');
      } catch (err) {
        const box = form.querySelector('#b-erro');
        box.hidden = false;
        const lista = err.detalhes && err.detalhes.conflitos;
        box.innerHTML = `<strong>${esc(err.message)}</strong>${lista ? `<ul>${lista.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}`;
      }
    });
  }

  function abrirBloqueio(id) {
    const u = usuario();
    const b = agenda.bloqueiosDoDia(est.data).find((x) => x.id === id);
    if (!b) { fecharPainel(); return; }
    const p = prof(b.profissionalId);
    abrirPainel(`${p.nome} ausente`, `
      <div class="ficha">
        <div class="linha"><span>Quando</span><span>${dataCurta(b.data)} · ${R.hhmm(b.inicio)}–${R.hhmm(b.fim)}</span></div>
        <div class="linha"><span>Motivo</span><span>${esc(b.motivo)}</span></div>
        <div class="linha"><span>Bloqueado por</span><span>${esc(agenda.nomeUsuario(b.criadoPor))}</span></div>
      </div>
      ${R.podeRemoverBloqueio(u, b)
        ? `<div class="acoes"><button class="btn perigo" data-acao="remover-bloqueio" data-id="${b.id}">Remover bloqueio</button></div>`
        : '<p class="nota">Só a recepção ou o próprio profissional removem este bloqueio.</p>'}`, { tipo: 'bloqueio', id });
  }

  /* ---------- menu e equipe ---------- */

  function abrirMenu(confirmando) {
    const u = usuario();
    abrirPainel(u.nome, `
      <div class="acoes" style="flex-direction:column;align-items:stretch">
        ${NUVEM ? '<button class="btn" data-acao="sair">Sair deste aparelho</button>' : window.USUARIO_FIXO ? '' : '<button class="btn" data-acao="sair">Trocar usuário</button>'}
      </div>
      ${NUVEM ? '' : `<div class="pagamento">
        <span class="rotulo-campo">Sobre este protótipo</span>
        <p class="nota">Os dados ficam só neste navegador. Para ver dois aparelhos ao mesmo tempo, abra a página em duas abas, entre como pessoas diferentes e marque nas duas: uma aba vê a mudança da outra na hora.</p>
        ${confirmando
          ? `<div class="confirmar"><strong>Apagar todas as consultas, bloqueios e avulsos deste aparelho?</strong>
              <div class="acoes"><button class="btn perigo cheio" data-acao="restaurar-sim">Sim, zerar</button><button class="btn" data-acao="menu">Voltar</button></div></div>`
          : '<button class="btn link" style="justify-self:start" data-acao="restaurar">Zerar agenda</button>'}
      </div>`}`, { tipo: 'menu' });
  }

  function abrirEquipe(confirmar) {
    const u = usuario();
    const profs = agenda.profissionais().filter((p) => !p.removido);
    const linha = (p) => `<li>
      <span class="bolinha" style="--cor:${p.cor}"></span>
      <span><strong>${esc(p.nome)}</strong><br><small class="mudo">${p.tipo === 'FIXO' ? 'Fixo · login próprio' : 'Avulso · sem login'} · prefere ${esc(sala(p.salaPreferencialId).nome)}${p.ativo ? '' : ' · inativo'}</small></span>
      ${p.tipo === 'AVULSO' ? (confirmar === p.id
        ? `<span class="acao confirma">Apagar? <button class="btn perigo cheio" data-acao="apagar-sim" data-id="${p.id}">Sim</button><button class="btn" data-acao="equipe">Não</button></span>`
        : `<span class="acao"><button class="btn link" data-acao="alternar" data-id="${p.id}">${p.ativo ? 'Desativar' : 'Ativar'}</button><button class="btn link perigo-texto" data-acao="apagar" data-id="${p.id}">Apagar</button></span>`) : ''}
    </li>`;
    abrirPainel('Equipe', `
      <div class="equipe">
        <span class="rotulo-campo">Fixos</span>
        <ul>${profs.filter((p) => p.tipo === 'FIXO').map(linha).join('')}</ul>
        <span class="rotulo-campo" style="margin-top:.5rem">Avulsos</span>
        <ul>${profs.filter((p) => p.tipo === 'AVULSO').map(linha).join('')}</ul>
      </div>
      <form id="form-avulso" style="display:grid;gap:.6rem" novalidate>
        <label class="campo"><span>Novo avulso</span><input id="a-nome" placeholder="Ex.: Dr. Paulo" autocomplete="off"></label>
        <div id="a-erro" class="situacao erro" hidden></div>
        <div class="acoes"><button class="btn primario" type="submit">Adicionar</button></div>
      </form>`, { tipo: 'equipe' });
    document.getElementById('form-avulso').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const p = await agenda.adicionarAvulso(u, document.getElementById('a-nome').value);
        abrirEquipe();
        mostrarAviso(`${p.nome} adicionado.`);
      } catch (err) {
        const box = document.getElementById('a-erro');
        box.hidden = false;
        box.textContent = err.message;
      }
    });
  }

  /* ---------- eventos ---------- */

  document.addEventListener('click', async (e) => {
    const alvo = e.target.closest('[data-acao]');
    if (!alvo) return;
    if (ignorarClique && alvo.closest('#grade-area')) return; // foi um deslize, não um toque
    const acao = alvo.dataset.acao;
    const u = usuario();
    try {
      switch (acao) {
        case 'entrar':
          est.usuarioId = alvo.dataset.id; salvarPref('usuario', est.usuarioId);
          est.rolouParaAgora = false; renderAgenda(); break;
        case 'sair':
          if (NUVEM) { fecharPainel(); await agenda.sair(); est.usuarioId = null; renderLogin(); break; }
          if (window.USUARIO_FIXO) break;
          est.usuarioId = null; salvarPref('usuario', ''); fecharPainel(); renderEntrada(); break;
        case 'ir-dia': irPara(alvo.dataset.data); break;
        case 'hoje': est.rolouParaAgora = false; irPara(hojeStr()); break;
        case 'filtro': est.soMinha = alvo.dataset.v === '1'; salvarPref('soMinha', est.soMinha ? '1' : '0'); renderAgenda(); break;
        case 'nova': {
          const abrir = () => abrirFormConsulta({ salaId: alvo.dataset.sala, inicio: alvo.dataset.min ? Number(alvo.dataset.min) : null });
          // Espaço vazio: acende com "+ 09:30" por um instante e já abre a marcação com sala e horário preenchidos.
          if (alvo.classList.contains('vazio') && !movimentoReduzido()) { alvo.classList.add('tocado'); setTimeout(abrir, 170); }
          else abrir();
          break;
        }
        case 'ver': abrirDetalhe(alvo.dataset.id); break;
        case 'editar': abrirFormConsulta({ id: alvo.dataset.id }); break;
        case 'desmarcar': abrirDetalhe(alvo.dataset.id, true); break;
        case 'desmarcar-sim': {
          const c = await agenda.desmarcar(u, alvo.dataset.id);
          fecharPainel(); renderAgenda(); mostrarAviso(`Desmarquei ${c.paciente}. O horário ficou livre.`); break;
        }
        case 'status':
          await agenda.mudarStatus(u, alvo.dataset.id, alvo.dataset.status);
          renderAgenda(); abrirDetalhe(alvo.dataset.id); break;
        case 'bloquear': abrirFormBloqueio(); break;
        case 'ver-bloqueio': abrirBloqueio(alvo.dataset.id); break;
        case 'remover-bloqueio':
          await agenda.removerBloqueio(u, alvo.dataset.id); fecharPainel(); renderAgenda(); mostrarAviso('Bloqueio tirado. Agenda liberada.'); break;
        case 'menu': abrirMenu(); break;
        case 'restaurar': abrirMenu(true); break;
        case 'restaurar-sim':
          agenda.restaurarExemplo(); est.data = diaInicial(); est.rolouParaAgora = false;
          fecharPainel(); renderAgenda(); mostrarAviso('Agenda zerada.'); break;
        case 'equipe': abrirEquipe(); break;
        case 'alternar': await agenda.alternarAtivo(u, alvo.dataset.id); abrirEquipe(); break;
        case 'apagar': abrirEquipe(alvo.dataset.id); break;
        case 'apagar-sim': {
          const apagado = await agenda.apagarAvulso(u, alvo.dataset.id);
          abrirEquipe(); renderAgenda(); mostrarAviso(`${apagado.nome} saiu da equipe.`); break;
        }
        case 'fechar': fecharPainel(); break;
        default: break;
      }
    } catch (err) {
      mostrarAviso(err.message);
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'escolher-dia' && e.target.value) irPara(e.target.value);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !painel.hidden) fecharPainel();
  });

  // Outra aba (outro "aparelho") mudou a agenda: atualiza na hora.
  function atualizouDeFora() {
    if (!usuario()) return;
    renderAgenda();
    const atual = est.painelAtual;
    if (atual && atual.tipo === 'consulta') abrirDetalhe(atual.id);
    if (atual && atual.tipo === 'bloqueio') abrirBloqueio(atual.id);
    if (atual && atual.tipo === 'equipe') abrirEquipe();
  }
  window.addEventListener('storage', (e) => {
    if (NUVEM || e.key !== window.Dados.CHAVE || !usuario()) return;
    atualizouDeFora();
    mostrarAviso('Alguém mexeu na agenda agora. Já atualizei.');
  });

  // Atualiza linha do "agora" e status de atraso a cada minuto.
  setInterval(() => { if (usuario()) renderAgenda(); }, 60000);

  // Android: a barra do sistema acompanha a cor do topo
  try {
    const cor = document.createElement('meta');
    cor.name = 'theme-color';
    cor.content = getComputedStyle(document.documentElement).getPropertyValue('--bloco').trim() || '#5b47e0';
    document.head.appendChild(cor);
  } catch (e) { /* ignore */ }
  window.addEventListener('scroll', () => { document.body.classList.toggle('rolou', window.scrollY > 160); }, { passive: true });

  if (NUVEM) {
    est.usuarioId = null;
    iniciarNuvem();
  } else {
    if (est.usuarioId && !agenda.usuario(est.usuarioId)) est.usuarioId = null;
    renderAgenda();
  }

  // App instalado (iPhone/Android): guarda os arquivos para abrir rápido.
  if (NUVEM && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
