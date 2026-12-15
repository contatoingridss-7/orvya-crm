-- Novos horários de atendimento (combinados em 15/12/2026).
-- IC Supra: segunda a sexta, 8h às 17h24; sábado e domingo fechados.
-- LocPress: segunda a sexta, 9h às 18h; sábado, 9h às 13h; domingo fechado.
-- Já aplicado em produção por script em 15/12/2026 (cópia anterior em exports/backup-horarios-2026-12-15.json);
-- este arquivo registra a mudança e é seguro rodar de novo.

update public.whatsapp_after_hours a
   set hours = '{"1":["08:00","17:24"],"2":["08:00","17:24"],"3":["08:00","17:24"],"4":["08:00","17:24"],"5":["08:00","17:24"]}'::jsonb,
       message = 'Olá! Aqui é a IC Supra Hospitalar. Recebemos sua mensagem! Nosso atendimento é de segunda a sexta, das 8h às 17h24. Sábado e domingo estamos fechados. Um consultor fala com você {retorno}.',
       updated_at = now()
  from public.companies c
 where c.id = a.company_id and c.name like 'IC%';

update public.whatsapp_after_hours a
   set hours = '{"1":["09:00","18:00"],"2":["09:00","18:00"],"3":["09:00","18:00"],"4":["09:00","18:00"],"5":["09:00","18:00"],"6":["09:00","13:00"]}'::jsonb,
       message = 'Olá! Aqui é a LocPress Saúde. Recebemos sua mensagem! Nosso atendimento é de segunda a sexta, das 9h às 18h, e aos sábados, das 9h às 13h. Domingo fechado. Um consultor fala com você {retorno}.',
       updated_at = now()
  from public.companies c
 where c.id = a.company_id and c.name like 'LocPress%';

-- Respostas rápidas /horario (as duas empresas) e /endereco (IC).
update public.quick_replies q
   set body = 'HORARIO DE ATENDIMENTO' || E'\n\n' || 'SEGUNDA - SEXTA: 8H - 17H24' || E'\n' || 'SABADO E DOMINGO: FECHADO' || E'\n\n' || 'NÃO FECHA PARA ALMOÇO'
  from public.companies c
 where c.id = q.company_id and c.name like 'IC%' and q.shortcut = 'horario';

update public.quick_replies q
   set body = 'Nosso atendimento é de segunda a sexta, das 9h às 18h, e aos sábados, das 9h às 13h. Domingo fechado.'
  from public.companies c
 where c.id = q.company_id and c.name like 'LocPress%' and q.shortcut = 'horario';

update public.quick_replies q
   set body = replace(q.body, E'SEG – SEX: 8H – 18H\nSABADO: 8H – 11H', E'SEG – SEX: 8H – 17H24\nSÁBADO E DOMINGO: FECHADO')
  from public.companies c
 where c.id = q.company_id and c.name like 'IC%' and q.shortcut = 'endereco';
