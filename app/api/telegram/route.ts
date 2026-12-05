import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { aplicarNoBanco } from "@/lib/acoes";
import { telegram } from "@/lib/canais";
import { decifrar } from "@/lib/cofre";
import { repo } from "@/lib/data";
import { ACOES, type Acao } from "@/lib/prospeccao";
import { ROTULO_ACAO } from "@/lib/rotinas";

export const dynamic = "force-dynamic";

type Update = {
  message?: { chat: { id: number }; text?: string };
  callback_query?: { id: string; data?: string; message?: { chat: { id: number }; message_id: number } };
};

/**
 * Webhook do bot do Telegram da pessoa. O Telegram manda o segredo no
 * cabeçalho; só a conversa ligada pelo código de vínculo pode agir.
 */
export async function POST(req: Request) {
  const s = await repo().getSettings();
  const tg = s.prospeccao?.canais?.telegram;
  if (!tg) return NextResponse.json({ ok: true });
  const enviado = Buffer.from(req.headers.get("x-telegram-bot-api-secret-token") ?? "");
  const esperado = Buffer.from(decifrar(tg.segredo));
  if (enviado.length !== esperado.length || !timingSafeEqual(enviado, esperado)) return NextResponse.json({ error: "segredo" }, { status: 401 });
  const token = decifrar(tg.token);
  const u = (await req.json().catch(() => ({}))) as Update;

  // /start <código>: liga esta conversa ao sistema.
  if (u.message?.text?.startsWith("/start")) {
    const codigo = u.message.text.split(/\s+/)[1] ?? "";
    if (!tg.chat_id && codigo === tg.vinculo) {
      await repo().updateSettings({ prospeccao: { ...s.prospeccao!, canais: { ...s.prospeccao!.canais, telegram: { ...tg, chat_id: u.message.chat.id } } } });
      await telegram(token, "sendMessage", { chat_id: u.message.chat.id, text: "Pronto: os alertas do Sem Planilhas chegam nesta conversa." });
    } else if (tg.chat_id !== u.message.chat.id) {
      await telegram(token, "sendMessage", { chat_id: u.message.chat.id, text: "Para ligar esta conversa, use o link com o código que aparece em Rotinas, no Sem Planilhas." });
    }
    return NextResponse.json({ ok: true });
  }

  const q = u.callback_query;
  if (!q?.data || !q.message) return NextResponse.json({ ok: true });
  if (q.message.chat.id !== tg.chat_id) {
    await telegram(token, "answerCallbackQuery", { callback_query_id: q.id, text: "Conversa não autorizada." }).catch(() => {});
    return NextResponse.json({ ok: true });
  }
  const [acao, id] = q.data.split(":");
  const r = ACOES.includes(acao as Acao) && id ? await aplicarNoBanco(id, acao as Acao, { origem: "Telegram" }) : { ok: false as const, error: "Ação inválida." };
  await telegram(token, "answerCallbackQuery", { callback_query_id: q.id, text: r.ok ? `${r.p.empresa}: ${ROTULO_ACAO[acao]}` : r.error }).catch(() => {});
  if (r.ok) await telegram(token, "editMessageReplyMarkup", { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: `✓ ${ROTULO_ACAO[acao]}`, callback_data: "feito" }]] } }).catch(() => {});
  return NextResponse.json({ ok: true });
}
