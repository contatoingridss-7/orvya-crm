"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { pushConfig } from "@/lib/push/config";
import { pushToUsers } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type PushResult = { ok: true; message?: string } | { ok: false; error: string };

const subscriptionSchema = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
});

/** Guarda (ou atualiza) este aparelho como destino dos avisos da própria pessoa. O RLS só deixa gravar o próprio. */
export async function savePushSubscription(input: unknown): Promise<PushResult> {
  if (!pushConfig()) return { ok: false, error: "Os avisos ainda não foram configurados no servidor." };
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Aparelho inválido para receber avisos." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Faça login de novo." };

  const userAgent = ((await headers()).get("user-agent") ?? "").slice(0, 300) || null;
  const { error } = await supabase.from("push_subscriptions").upsert(
    { user_id: auth.user.id, endpoint: parsed.data.endpoint, p256dh: parsed.data.keys.p256dh, auth: parsed.data.keys.auth, user_agent: userAgent },
    { onConflict: "endpoint" },
  );
  if (error) return { ok: false, error: "Não foi possível salvar o aparelho. A migration 0041 já foi rodada?" };
  return { ok: true };
}

/** Tira este aparelho da lista de avisos (a pessoa desativou ou saiu). */
export async function removePushSubscription(endpoint: string): Promise<PushResult> {
  if (!z.url().max(1000).safeParse(endpoint).success) return { ok: false, error: "Aparelho inválido." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Faça login de novo." };
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", auth.user.id);
  return error ? { ok: false, error: "Não foi possível desativar." } : { ok: true };
}

/** Aviso de teste para os aparelhos da própria pessoa: confirma na hora que o aviso chega. */
export async function sendTestPush(): Promise<PushResult> {
  if (!pushConfig()) return { ok: false, error: "Os avisos ainda não foram configurados no servidor." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Faça login de novo." };
  const r = await pushToUsers(createAdminClient(), [auth.user.id], {
    title: "Orvya: avisos ativados",
    body: "Pronto. Você vai receber aqui o aviso de cada mensagem nova.",
    url: "/",
    tag: "orvya-teste",
  });
  if (!r.sent) return { ok: false, error: "O aviso de teste não saiu. Tente ativar de novo." };
  return { ok: true, message: "Aviso de teste enviado." };
}
