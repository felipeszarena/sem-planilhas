import type { Alerta } from "./index.ts";
import { cartao } from "./index.ts";
import { ROTULO } from "../actions.ts";

/**
 * Telegram: crie um bot com o @BotFather, mande /start para ele e use o
 * chat id (o "sem-planilhas init" mostra como achar). Os botões funcionam sem
 * servidor público: o "sem-planilhas serve" busca os cliques (getUpdates).
 */
const TOKEN = () => process.env.TELEGRAM_BOT_TOKEN;
const CHAT = () => process.env.TELEGRAM_CHAT_ID;
export const configurado = () => Boolean(TOKEN() && CHAT());

export async function api<T = any>(metodo: string, body: unknown): Promise<T> {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN()}/${metodo}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(40_000) });
  const j = (await r.json()) as { ok: boolean; result: T; description?: string };
  if (!j.ok) throw new Error(`Telegram ${metodo}: ${j.description}`);
  return j.result;
}

export async function enviar(a: Alerta) {
  await api("sendMessage", {
    chat_id: CHAT(),
    text: cartao(a),
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [a.botoes.map((b) => ({ text: ROTULO[b], callback_data: `${b}:${a.p.id}` }))] },
  });
  if (a.texto) await api("sendMessage", { chat_id: CHAT(), text: a.texto });
}
export const texto = (t: string) => api("sendMessage", { chat_id: CHAT(), text: t.slice(0, 4000), link_preview_options: { is_disabled: true } });
