import { sendNotification } from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pushConfig } from "@/lib/push/config";

// Envio do aviso de mensagem nova. Só em código de servidor.
// O conteúdo é mínimo de propósito (LGPD): nome do cliente e texto da mensagem não viajam no aviso.

export type PushPayload = { title: string; body: string; url: string; tag: string };
export type PushSub = { id: string; endpoint: string; p256dh: string; auth: string };

export type SendResult = { sent: number; gone: string[]; failed: number };

/** Manda o aviso a cada aparelho. Devolve quantos saíram e quais aparelhos não existem mais (404/410). */
export async function sendToSubscriptions(subs: PushSub[], payload: PushPayload): Promise<SendResult> {
  const cfg = pushConfig();
  const result: SendResult = { sent: 0, gone: [], failed: 0 };
  if (!cfg || !subs.length) return result;
  const options = { vapidDetails: { subject: cfg.subject, publicKey: cfg.publicKey, privateKey: cfg.privateKey }, TTL: 3600, urgency: "high" as const };
  const body = JSON.stringify(payload);
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, options);
        result.sent += 1;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) result.gone.push(s.id);
        else result.failed += 1;
      }
    }),
  );
  return result;
}

/** Aparelhos das pessoas dadas. Se a tabela ainda não existe (migration 0041 não rodada), devolve vazio. */
export async function subscriptionsOf(admin: SupabaseClient, userIds: string[]): Promise<PushSub[]> {
  if (!userIds.length) return [];
  const { data, error } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", userIds);
  if (error || !data) return [];
  return data as PushSub[];
}

/** Envia e já apaga os aparelhos que o serviço de push (Google, Apple, Mozilla) disse que não existem mais. */
export async function pushToUsers(admin: SupabaseClient, userIds: string[], payload: PushPayload): Promise<SendResult> {
  const subs = await subscriptionsOf(admin, userIds);
  const result = await sendToSubscriptions(subs, payload);
  if (result.gone.length) await admin.from("push_subscriptions").delete().in("id", result.gone);
  if (result.sent) await admin.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).in("id", subs.map((s) => s.id).filter((id) => !result.gone.includes(id)));
  return result;
}

const CHANNEL_LABEL: Record<string, string> = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger" };

/**
 * Chegou mensagem de cliente: avisa a pessoa responsável pela conversa. Sem responsável, avisa a gestão da empresa
 * (gestores e administradores). Nunca derruba o registro da mensagem: quem chama trata o erro.
 */
export async function notifyInbound(admin: SupabaseClient, conversationId: string): Promise<void> {
  if (!pushConfig()) return;
  const { data: conv } = await admin
    .from("conversations")
    .select("id, company_id, assigned_to, channel, companies(slug, short_name)")
    .eq("id", conversationId)
    .maybeSingle<{ id: string; company_id: string; assigned_to: string | null; channel: string; companies: { slug: string; short_name: string } | null }>();
  if (!conv?.companies) return;

  let recipients: string[] = conv.assigned_to ? [conv.assigned_to] : [];
  if (!recipients.length) {
    const [{ data: managers }, { data: admins }] = await Promise.all([
      admin.from("memberships").select("user_id").eq("company_id", conv.company_id).eq("role", "gestor"),
      admin.from("profiles").select("id").eq("is_platform_admin", true).eq("active", true),
    ]);
    recipients = [...new Set([...(managers ?? []).map((m: { user_id: string }) => m.user_id), ...(admins ?? []).map((a: { id: string }) => a.id)])];
  }
  if (!recipients.length) return;

  // Só pessoas ativas.
  const { data: active } = await admin.from("profiles").select("id").in("id", recipients).eq("active", true);
  const ids = (active ?? []).map((p: { id: string }) => p.id);
  await pushToUsers(admin, ids, {
    title: `${conv.companies.short_name}: mensagem nova`,
    body: `Um cliente escreveu no ${CHANNEL_LABEL[conv.channel] ?? "Orvya"}. Toque para abrir.`,
    url: `/${conv.companies.slug}/conversas?c=${conv.id}`,
    tag: conv.id,
  });
}
