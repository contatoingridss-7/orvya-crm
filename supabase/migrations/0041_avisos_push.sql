-- =====================================================================
-- Orvya — Aparelhos que recebem o aviso de mensagem nova (Web Push), mesmo com o Orvya fechado.
--
-- Cada linha é um navegador ou celular de uma pessoa que tocou em "Ativar avisos". O aviso sai do servidor
-- quando chega mensagem de cliente: vai para a pessoa responsável pela conversa (ou, sem responsável, para a gestão).
-- A pessoa vê e apaga só os próprios aparelhos; o envio usa a chave de serviço e lê todos.
-- Sem esta migration o Orvya funciona igual; só o aviso com o app fechado fica desligado.
-- Pode ser executado mais de uma vez.
-- =====================================================================

create table if not exists public.push_subscriptions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  endpoint      text not null unique check (char_length(endpoint) between 20 and 1000),
  p256dh        text not null check (char_length(p256dh) between 20 and 200),
  auth          text not null check (char_length(auth) between 8 and 100),
  user_agent    text check (user_agent is null or char_length(user_agent) <= 300),
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
