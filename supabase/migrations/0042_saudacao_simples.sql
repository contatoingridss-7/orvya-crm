-- =====================================================================
-- Orvya — Saudação automática curta e igual para todas as empresas (pedido de 11/12/2026).
--
-- A equipe reclamou do menu de assunto no primeiro contato: o cliente manda "oi" ou "boa tarde" e não toca
-- em nenhuma opção. Agora a resposta automática é uma frase curta que convida a pessoa a falar:
--   "Oi! Você está falando com a <empresa>. Tudo bem? Em que posso te ajudar?"
--
-- 1) WhatsApp (whatsapp_triage): sem botões = só o texto. A triagem com botões continua disponível em
--    Automações → Saudação automática (basta cadastrar botões), mas fica desligada por padrão.
-- 2) Instagram e Messenger: menu de assunto desligado; entra a "boas-vindas simples" (ig_auto_replies, trigger welcome).
-- 3) Resposta rápida /saudacao (a que a equipe manda): mesma frase, sem botões, com {nome} e {vendedor}.
--
-- Rode depois da 0036 (ela cria a /saudacao antiga com botões). Pode ser executado mais de uma vez.
-- Para voltar ao menu de assunto: Automações → cadastre os botões de novo e religue o menu do Instagram.
-- =====================================================================

-- 1) WhatsApp
update public.whatsapp_triage t
set enabled = true,
    intro = 'Oi! Você está falando com a ' || c.name || '. Tudo bem? Em que posso te ajudar?',
    options = '[]'::jsonb,
    updated_at = now()
from public.companies c
where c.id = t.company_id and c.slug in ('ic-supra', 'locpress');

-- 2) Instagram e Messenger
update public.ig_welcome_menu m
set enabled = false, updated_at = now()
from public.companies c
where c.id = m.company_id and c.slug in ('ic-supra', 'locpress');

update public.ig_auto_replies r
set reply = 'Oi! Você está falando com a ' || c.name || '. Tudo bem? Em que posso te ajudar?', active = true
from public.companies c
where c.id = r.company_id and c.slug in ('ic-supra', 'locpress') and r.trigger = 'welcome';

insert into public.ig_auto_replies (company_id, trigger, keywords, reply, position, active)
select c.id, 'welcome', '{}', 'Oi! Você está falando com a ' || c.name || '. Tudo bem? Em que posso te ajudar?', 0, true
from public.companies c
where c.slug in ('ic-supra', 'locpress')
  and not exists (select 1 from public.ig_auto_replies r where r.company_id = c.id and r.trigger = 'welcome');

-- 3) Resposta rápida /saudacao
update public.quick_replies q
set body = 'Oi, {nome}! Aqui é {vendedor}, da *' || c.name || '*. Tudo bem? Em que posso te ajudar?',
    with_menu = false
from public.companies c
where c.id = q.company_id and c.slug in ('ic-supra', 'locpress') and q.shortcut = 'saudacao';
