-- Atualização de horários: 07:00 às 21:00, de 5 em 5 minutos.
-- Rode uma vez no SQL Editor do Supabase. Não apaga nenhuma consulta.
-- Serve para qualquer versão anterior (tira as regras antigas de horário, tenham o nome que tiverem).
do $$
declare r record;
begin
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

alter table consulta add constraint consulta_horario
  check (inicio >= 420 and fim <= 1260 and inicio < fim and inicio % 5 = 0 and fim % 5 = 0);
alter table bloqueio add constraint bloqueio_horario
  check (inicio >= 420 and fim <= 1260 and inicio < fim);
