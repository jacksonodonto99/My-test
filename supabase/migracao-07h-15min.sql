-- Atualização: agenda começa às 07:00 e aceita consultas de 15 em 15 minutos.
-- Rode uma vez no SQL Editor do Supabase. Não apaga nenhuma consulta.

do $$
declare r record;
begin
  -- tira as regras antigas de horário (08:00, 30 em 30 min)
  for r in
    select conrelid::regclass as tabela, conname
    from pg_constraint
    where contype = 'c'
      and conrelid in ('public.consulta'::regclass, 'public.bloqueio'::regclass)
      and pg_get_constraintdef(oid) like '%inicio%'
  loop
    execute format('alter table %s drop constraint %I', r.tabela, r.conname);
  end loop;
end $$;

-- regras novas: segunda a sábado (a regra do domingo continua), 07:00 às 21:00, de 15 em 15 minutos
alter table consulta add constraint consulta_horario
  check (inicio >= 420 and fim <= 1260 and inicio < fim and inicio % 15 = 0 and fim % 15 = 0);
alter table bloqueio add constraint bloqueio_horario
  check (inicio >= 420 and fim <= 1260 and inicio < fim);
