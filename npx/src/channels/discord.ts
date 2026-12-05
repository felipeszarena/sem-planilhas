import type { Alerta } from "./index.ts";
import { cartao } from "./index.ts";

/**
 * Discord por webhook: o mais simples de ligar (Configurações do canal →
 * Integrações → Webhooks). Webhook não recebe cliques, então as ações saem
 * pelo Telegram ou pelo comando "sem-planilhas marcar <id> <ação>".
 */
const URL = () => process.env.DISCORD_WEBHOOK_URL;
export const configurado = () => Boolean(URL());

async function post(content: string) {
  const r = await fetch(URL()!, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: content.slice(0, 1990), allowed_mentions: { parse: [] }, flags: 4 }) });
  if (!r.ok) throw new Error(`Discord ${r.status}: ${await r.text()}`);
}

export async function enviar(a: Alerta) {
  await post(cartao(a));
  // Mensagem só com o texto: no celular, "Copiar texto" copia exatamente o que enviar.
  if (a.texto) await post(a.texto);
}
export const texto = post;
