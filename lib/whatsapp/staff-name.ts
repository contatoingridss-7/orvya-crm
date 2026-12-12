/**
 * Assinatura das mensagens de texto enviadas por pessoa da equipe: o nome completo em negrito,
 * uma linha em branco e o texto (como no WhatsApp da loja). O cliente sabe com quem fala.
 * Não vale para mensagens automáticas, modelos, mídia nem localização.
 */
export function signMessage(fullName: string | null | undefined, text: string): string {
  const name = (fullName ?? "").replace(/[*_~`]/g, "").replace(/\s+/g, " ").trim();
  if (!name) return text;
  const signature = `*${name}*`;
  // Já assinada (ex.: reenvio ou resposta rápida que começa pelo nome): não duplica.
  if (text.trimStart().startsWith(signature)) return text;
  return `${signature}\n\n${text}`;
}
