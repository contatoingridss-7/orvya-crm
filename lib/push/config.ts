// Avisos de mensagem nova no celular e no computador (Web Push). As chaves ficam no ambiente do servidor.
// Sem elas o recurso fica desligado: nada é enviado e a tela não oferece ativar.

export type PushConfig = { publicKey: string; privateKey: string; subject: string };

export function pushConfig(): PushConfig | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  // O "subject" vai para o serviço de push (Google, Apple, Mozilla): endereço do app, nunca e-mail pessoal.
  const subject = process.env.VAPID_SUBJECT?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://orvya-crm.vercel.app";
  return { publicKey, privateKey, subject };
}

/** Só a chave pública vai para o navegador (a tela de ativar precisa dela). */
export function pushPublicKey(): string | null {
  return pushConfig()?.publicKey ?? null;
}
