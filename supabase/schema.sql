-- =====================================================================
-- Agenda da Clínica: banco de dados (Supabase / Postgres)
--
-- Como usar: no painel do Supabase, abra "SQL Editor", cole este arquivo
-- inteiro e clique em "Run". Pode rodar de novo sem problema: ele apaga e
-- recria tudo do zero (CUIDADO: isso apaga as consultas já gravadas).
--
-- Login: cada pessoa toca no próprio nome e digita a senha. Ninguém usa e-mail:
-- por baixo, o app usa um e-mail interno fixo (u-jackson@agenda-clinica.app etc.).
-- Este arquivo já cria os 5 logins com as senhas da seção 7.
--
-- As regras da agenda ficam AQUI, no servidor, e não só na tela:
--   * uma sala nunca tem duas consultas ao mesmo tempo   (exclusion constraint)
--   * um profissional nunca está em dois lugares          (exclusion constraint)
--   * ninguém marca por cima de um bloqueio               (trigger)
--   * dentista só marca para si mesmo; recepção para todos (RLS)
--   * pagamento só a recepção e o profissional que atende veem (RLS)
--   * duas pessoas editando a mesma consulta: só a primeira grava (versão)
-- =====================================================================

drop trigger if exists antes_criar_login on auth.users;
drop table if exists config cascade;
drop table if exists historico, pagamento, bloqueio, consulta, usuario, profissional, sala cascade;
drop function if exists eu_id, eu_papel, eu_prof, eh_recepcao, antes_criar_login, consulta_antes_gravar, consulta_historico, bloqueio_antes_gravar cascade;

create extension if not exists btree_gist;

-- ---------- 1. tabelas ----------

create table sala (
  id    text primary key,
  nome  text not null,
  ativa boolean not null default true,
  ordem int not null default 0
);

create table profissional (
  id                   text primary key,
  nome                 text not null,
  curto                text not null,
  tipo                 text not null check (tipo in ('FIXO', 'AVULSO')),
  sala_preferencial_id text references sala (id),
  cor                  text not null default '#5b47e0',
  ativo                boolean not null default true,
  removido             boolean not null default false
);

create table usuario (
  id              text primary key,
  nome            text not null,
  email           text not null unique, -- e-mail interno do login (a pessoa nunca vê)
  papel           text not null check (papel in ('RECEPCAO', 'DENTISTA')),
  profissional_id text references profissional (id)
);


create table consulta (
  id              text primary key,
  paciente        text not null check (length(trim(paciente)) > 0),
  profissional_id text not null references profissional (id),
  sala_id         text not null references sala (id),
  data            date not null,
  inicio          int  not null,   -- minutos desde 00:00 (480 = 08:00)
  fim             int  not null,
  procedimento    text not null default '',
  status          text not null default 'AGENDADO'
                  check (status in ('AGENDADO', 'CHEGOU', 'EM_ATENDIMENTO', 'FINALIZADO', 'FALTOU', 'DESMARCADO')),
  criado_por      text not null references usuario (id),
  atualizado_por  text references usuario (id),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  versao          int not null default 1,
  -- segunda a sábado, 08:00 às 21:00, de 30 em 30 minutos
  check (extract(isodow from data) <> 7),
  check (inicio >= 480 and fim <= 1260 and inicio < fim and inicio % 30 = 0 and fim % 30 = 0),
  -- A REGRA PRINCIPAL: nada de duas consultas na mesma sala, nem o mesmo profissional em dois lugares.
  constraint sala_ocupada exclude using gist
    (sala_id with =, data with =, int4range(inicio, fim) with &&) where (status <> 'DESMARCADO'),
  constraint profissional_ocupado exclude using gist
    (profissional_id with =, data with =, int4range(inicio, fim) with &&) where (status <> 'DESMARCADO')
);
create index on consulta (data);

create table pagamento (
  id          bigint generated always as identity primary key,
  consulta_id text not null references consulta (id) on delete cascade,
  forma       text not null check (forma in ('PIX', 'DINHEIRO', 'DEBITO', 'CREDITO')),
  valor       numeric(10, 2) not null check (valor > 0),
  parcelas    int not null default 1 check (parcelas between 1 and 24)
);
create index on pagamento (consulta_id);

create table bloqueio (
  id              text primary key,
  profissional_id text not null references profissional (id),
  data            date not null,
  inicio          int not null,
  fim             int not null,
  motivo          text not null default 'Ausência',
  criado_por      text not null references usuario (id),
  check (inicio >= 480 and fim <= 1260 and inicio < fim),
  constraint bloqueio_repetido exclude using gist
    (profissional_id with =, data with =, int4range(inicio, fim) with &&)
);

create table historico (
  id          bigint generated always as identity primary key,
  consulta_id text not null,
  usuario_id  text,
  acao        text not null,
  quando      timestamptz not null default now()
);
create index on historico (consulta_id);

-- ---------- 2. quem está logado ----------

create function eu_id() returns text language sql stable security definer set search_path = public as
  $$ select id from usuario where lower(email) = lower(auth.jwt() ->> 'email') $$;
create function eu_papel() returns text language sql stable security definer set search_path = public as
  $$ select papel from usuario where lower(email) = lower(auth.jwt() ->> 'email') $$;
create function eu_prof() returns text language sql stable security definer set search_path = public as
  $$ select profissional_id from usuario where lower(email) = lower(auth.jwt() ->> 'email') $$;
create function eh_recepcao() returns boolean language sql stable as
  $$ select coalesce(eu_papel() = 'RECEPCAO', false) $$;


-- ---------- 3. regras que o banco garante ----------

create function consulta_antes_gravar() returns trigger language plpgsql security definer set search_path = public as $$
declare
  b bloqueio;
begin
  if tg_op = 'UPDATE' then
    -- edição simultânea: quem abriu uma versão antiga não grava por cima
    if new.versao <> old.versao + 1 then
      raise exception 'VERSAO: % alterou esta consulta enquanto você editava.',
        coalesce((select nome from usuario where id = old.atualizado_por), 'Alguém')
        using errcode = 'P0001';
    end if;
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
  else
    new.criado_por := coalesce(eu_id(), new.criado_por);
    new.versao := 1;
  end if;
  new.atualizado_por := coalesce(eu_id(), new.atualizado_por);
  new.atualizado_em := now();

  -- não marca por cima de bloqueio (curso, folga...)
  if new.status <> 'DESMARCADO' then
    select * into b from bloqueio
     where profissional_id = new.profissional_id and data = new.data
       and int4range(inicio, fim) && int4range(new.inicio, new.fim)
     limit 1;
    if found then
      raise exception 'BLOQUEIO: profissional ausente das % às % (%).',
        to_char(make_time(b.inicio / 60, b.inicio % 60, 0), 'HH24:MI'),
        to_char(make_time(b.fim / 60, b.fim % 60, 0), 'HH24:MI'), b.motivo
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

create trigger consulta_antes_gravar before insert or update on consulta
  for each row execute function consulta_antes_gravar();

create function consulta_historico() returns trigger language plpgsql security definer set search_path = public as $$
declare
  acao text;
begin
  if tg_op = 'INSERT' then
    acao := 'Marcou';
  elsif new.status is distinct from old.status then
    acao := case new.status
      when 'DESMARCADO' then 'Desmarcou'
      when 'AGENDADO' then 'Status: Agendado'
      when 'CHEGOU' then 'Status: Chegou'
      when 'EM_ATENDIMENTO' then 'Status: Em atendimento'
      when 'FINALIZADO' then 'Status: Finalizado'
      when 'FALTOU' then 'Status: Faltou' end;
  elsif (new.data, new.inicio, new.fim) is distinct from (old.data, old.inicio, old.fim) then
    acao := 'Alterou horário ' || to_char(make_time(old.inicio / 60, old.inicio % 60, 0), 'HH24:MI')
         || ' → ' || to_char(make_time(new.inicio / 60, new.inicio % 60, 0), 'HH24:MI');
  else
    acao := 'Alterou detalhes';
  end if;
  insert into historico (consulta_id, usuario_id, acao) values (new.id, new.atualizado_por, acao);
  return null;
end $$;

create trigger consulta_historico after insert or update on consulta
  for each row execute function consulta_historico();

create function bloqueio_antes_gravar() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.criado_por := coalesce(eu_id(), new.criado_por);
  if exists (select 1 from consulta
              where profissional_id = new.profissional_id and data = new.data and status <> 'DESMARCADO'
                and int4range(inicio, fim) && int4range(new.inicio, new.fim)) then
    raise exception 'PACIENTE: Tem paciente marcado nesse período. Remarca eles antes de bloquear.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger bloqueio_antes_gravar before insert on bloqueio
  for each row execute function bloqueio_antes_gravar();

-- ---------- 4. permissões (Row Level Security) ----------

alter table sala         enable row level security;
alter table profissional enable row level security;
alter table usuario      enable row level security;
alter table consulta     enable row level security;
alter table pagamento    enable row level security;
alter table bloqueio     enable row level security;
alter table historico    enable row level security;

-- todo mundo da clínica (logado e cadastrado) vê a agenda inteira
create policy ver on sala         for select to authenticated using (eu_id() is not null);
create policy ver on profissional for select to authenticated using (eu_id() is not null);
create policy ver on usuario      for select to authenticated using (eu_id() is not null);
create policy ver on consulta     for select to authenticated using (eu_id() is not null);
create policy ver on bloqueio     for select to authenticated using (eu_id() is not null);
create policy ver on historico    for select to authenticated using (eu_id() is not null);

-- marcar: recepção para qualquer profissional ativo; dentista só para si mesmo
create policy marcar on consulta for insert to authenticated with check (
  (eh_recepcao() or profissional_id = eu_prof())
  and exists (select 1 from profissional p where p.id = profissional_id and p.ativo)
);

-- alterar/desmarcar/status: recepção, quem marcou ou o profissional que atende;
-- e o resultado continua obedecendo "dentista só para si"
create policy alterar on consulta for update to authenticated
  using (eh_recepcao() or criado_por = eu_id() or profissional_id = eu_prof())
  with check (eh_recepcao() or profissional_id = eu_prof() or criado_por = eu_id());

-- pagamento: só a recepção e o profissional que atende
create policy pagamento_ver on pagamento for select to authenticated using (
  eh_recepcao() or exists (select 1 from consulta c where c.id = consulta_id and c.profissional_id = eu_prof()));
create policy pagamento_gravar on pagamento for insert to authenticated with check (
  eh_recepcao() or exists (select 1 from consulta c where c.id = consulta_id and c.profissional_id = eu_prof()));
create policy pagamento_apagar on pagamento for delete to authenticated using (
  eh_recepcao() or exists (select 1 from consulta c where c.id = consulta_id and c.profissional_id = eu_prof()));

-- bloqueio: recepção, ou o próprio dentista na agenda dele
create policy bloquear on bloqueio for insert to authenticated with check (eh_recepcao() or profissional_id = eu_prof());
create policy desbloquear on bloqueio for delete to authenticated
  using (eh_recepcao() or profissional_id = eu_prof() or criado_por = eu_id());

-- equipe: só a recepção cadastra, desativa e apaga avulsos
create policy equipe_incluir on profissional for insert to authenticated with check (eh_recepcao() and tipo = 'AVULSO');
create policy equipe_alterar on profissional for update to authenticated
  using (eh_recepcao() and tipo = 'AVULSO') with check (eh_recepcao() and tipo = 'AVULSO');

-- ---------- 5. ao vivo ----------
-- cada mudança nessas tabelas é enviada na hora para todos os aparelhos abertos
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;
alter publication supabase_realtime add table consulta, bloqueio, profissional, pagamento;

-- ---------- 6. dados fixos ----------

insert into sala (id, nome, ordem) values
  ('s1', 'Sala 1', 1), ('s2', 'Sala 2', 2), ('s3', 'Sala 3', 3);

insert into profissional (id, nome, curto, tipo, sala_preferencial_id, cor) values
  ('p-gleuberson', 'Dr. Gleuberson', 'Gleuberson', 'FIXO', 's1', '#16a34a'),
  ('p-laiane',     'Dra. Laiane',    'Laiane',     'FIXO', 's1', '#e0297a'),
  ('p-jackson',    'Dr. Jackson',    'Jackson',    'FIXO', 's3', '#2563eb'),
  ('p-laura',      'Dra. Laura',     'Laura',      'FIXO', 's3', '#f97316');

-- ---------- 7. logins ----------
-- Senha de cada um = nome em minúsculo, sem acento, + 123 (ex.: jackson123). Pode trocar aqui antes de rodar.
-- Depois de entrar uma vez, o aparelho fica conectado.

insert into usuario (id, nome, email, papel, profissional_id) values
  ('u-recepcao',   'Recepção',       'u-recepcao@agenda-clinica.app',   'RECEPCAO', null),
  ('u-gleuberson', 'Dr. Gleuberson', 'u-gleuberson@agenda-clinica.app', 'DENTISTA', 'p-gleuberson'),
  ('u-laiane',     'Dra. Laiane',    'u-laiane@agenda-clinica.app',     'DENTISTA', 'p-laiane'),
  ('u-jackson',    'Dr. Jackson',    'u-jackson@agenda-clinica.app',    'DENTISTA', 'p-jackson'),
  ('u-laura',      'Dra. Laura',     'u-laura@agenda-clinica.app',      'DENTISTA', 'p-laura');

-- cria (ou recria) os logins no Supabase Auth
delete from auth.users where email like '%@agenda-clinica.app';

with senhas (email, senha) as (values
  ('u-recepcao@agenda-clinica.app',   'recepcao123'),
  ('u-gleuberson@agenda-clinica.app', 'gleuberson123'),
  ('u-laiane@agenda-clinica.app',     'laiane123'),
  ('u-jackson@agenda-clinica.app',    'jackson123'),
  ('u-laura@agenda-clinica.app',      'laura123')
), novos as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current,
    phone_change, phone_change_token, reauthentication_token
  )
  select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', email,
         extensions.crypt(senha, extensions.gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}', '{}', now(), now(),
         '', '', '', '', '', '', '', ''
  from senhas
  returning id, email
)
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
       'email', now(), now(), now()
from novos;
