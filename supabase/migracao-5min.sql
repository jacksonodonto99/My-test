-- Atualização: horários de 5 em 5 minutos (07:00 às 21:00).
-- Rode uma vez no SQL Editor do Supabase. Não apaga nenhuma consulta.
alter table consulta drop constraint if exists consulta_horario;
alter table consulta add constraint consulta_horario
  check (inicio >= 420 and fim <= 1260 and inicio < fim and inicio % 5 = 0 and fim % 5 = 0);
