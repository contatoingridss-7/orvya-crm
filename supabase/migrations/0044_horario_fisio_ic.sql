-- 15/12/2026: Thays (fisioterapeuta) sai do sábado no rodízio da IC (loja fechada aos sábados),
-- pausa de almoço dela passa a ser 12h às 13h, e a resposta rápida /fisio-horario da IC ganha o horário novo.
-- Já aplicado em produção por script (cópia anterior em exports/backup-rodizio-fisio-ic-2026-12-15.json).
-- Os demais vendedores seguem recebendo leads no horário de almoço da fisioterapeuta.

update public.lead_distribution d
   set work_days = jsonb_set(d.work_days, array[p.id::text], '[1,2,3,4,5]'::jsonb),
       breaks    = jsonb_set(coalesce(d.breaks, '{}'::jsonb), array[p.id::text], '[["12:00","13:00"]]'::jsonb),
       updated_at = now()
  from public.companies c, public.profiles p
 where c.id = d.company_id and c.name like 'IC%' and p.full_name like 'Thays%';

update public.quick_replies q
   set body = E'ATENDIMENTO COM A FISIOTERAPEUTA\n- Segunda - Sexta: 8 - 12h e 13 - 17h24\n- Sábado e domingo: fechado\n\n👆🏼Estou na loja nesses horários, qualquer dúvida me sinalize, fico à disposição.'
  from public.companies c
 where c.id = q.company_id and c.name like 'IC%' and q.shortcut = 'fisio-horario';
