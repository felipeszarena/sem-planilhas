import "server-only";
import { decifrar } from "@/lib/cofre";
import { assinarAcao } from "@/lib/link-acao";
import type { Acao, Prospect, ProspeccaoConfig } from "@/lib/prospeccao";
import { ACOES_ALERTA, cartao, ROTULO_ACAO } from "@/lib/rotinas";

/**
 * Envio dos alertas de abordagem. Discord: webhook do canal (sem botões de
 * verdade, então cada ação é um link assinado que abre a confirmação).
 * Telegram: bot da pessoa, com botões que respondem pelo /api/telegram.
 */

type Canais = NonNullable<ProspeccaoConfig["canais"]>;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function telegram<T = unknown>(token: string, metodo: string, corpo: unknown): Promise<T> {
  const r = await fetch(`https://api.telegram.org/bot${token}/${metodo}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(15_000) });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; result?: T; description?: string };
  if (!j.ok) throw new Error(`Telegram: ${j.description ?? r.status}`);
  return j.result as T;
}

async function discord(webhook: string, corpo: unknown) {
  const r = await fetch(`${webhook}?wait=true`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`Discord respondeu ${r.status}: ${(await r.text()).slice(0, 120)}`);
}

/** Manda os cartões no canal escolhido. Devolve quantos foram. */
export async function enviarAlertas(canal: "discord" | "telegram", canais: Canais, itens: { p: Prospect; retomada: boolean }[], abertura: (p: Prospect) => string, base: string): Promise<number> {
  let n = 0;
  for (const { p, retomada } of itens) {
    const c = cartao(p, abertura(p), retomada);
    const acoes = (retomada ? ACOES_ALERTA.retomar : ACOES_ALERTA.abordar) as readonly Acao[];
    const abrir = `${base}/dashboard/prospeccao?empresa=${p.id}`;
    if (canal === "discord") {
      const d = canais.discord;
      if (!d) throw new Error("Discord não configurado.");
      const links = acoes.map((a) => `[${ROTULO_ACAO[a]}](${base}/a/${assinarAcao(p.id, a)})`).join(" · ");
      await discord(decifrar(d.webhook), {
        username: "Sem Planilhas",
        embeds: [{
          title: c.titulo.slice(0, 250),
          url: abrir,
          description: [...c.linhas, c.link ? `[Fonte](${c.link})` : "", "", links].filter((x, i, xs) => x || xs[i - 1]).join("\n").slice(0, 4000),
          color: retomada ? 0xf59e0b : 0x4679ea,
        }],
      });
      // A mensagem sozinha, para segurar e copiar no celular.
      await discord(decifrar(d.webhook), { username: "Sem Planilhas", content: c.mensagem.slice(0, 1900) });
    } else {
      const t = canais.telegram;
      if (!t?.chat_id) throw new Error("Telegram sem conversa ligada.");
      const token = decifrar(t.token);
      await telegram(token, "sendMessage", {
        chat_id: t.chat_id,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        text: [`<b>${esc(c.titulo)}</b>`, ...c.linhas.map(esc), c.link ? `<a href="${esc(c.link)}">Fonte</a> · <a href="${esc(abrir)}">Abrir no Sem Planilhas</a>` : `<a href="${esc(abrir)}">Abrir no Sem Planilhas</a>`].join("\n"),
        reply_markup: { inline_keyboard: [acoes.map((a) => ({ text: ROTULO_ACAO[a], callback_data: `${a}:${p.id}` }))] },
      });
      await telegram(token, "sendMessage", { chat_id: t.chat_id, text: c.mensagem });
    }
    n++;
  }
  return n;
}

/** Mensagem de texto no canal (avisos do sistema). */
export async function avisar(canal: "discord" | "telegram", canais: Canais, texto: string): Promise<void> {
  if (canal === "discord") {
    if (!canais.discord) throw new Error("Discord não configurado.");
    await discord(decifrar(canais.discord.webhook), { username: "Sem Planilhas", content: texto.slice(0, 1900) });
  } else {
    if (!canais.telegram?.chat_id) throw new Error("Telegram sem conversa ligada.");
    await telegram(decifrar(canais.telegram.token), "sendMessage", { chat_id: canais.telegram.chat_id, text: texto });
  }
}

/** Mensagem de teste, para conferir o canal. */
export async function testarCanal(canal: "discord" | "telegram", canais: Canais): Promise<void> {
  const texto = "Sem Planilhas: o canal de alertas está ligado. As próximas empresas para abordar chegam aqui.";
  if (canal === "discord") {
    if (!canais.discord) throw new Error("Discord não configurado.");
    await discord(decifrar(canais.discord.webhook), { username: "Sem Planilhas", content: texto });
  } else {
    if (!canais.telegram?.chat_id) throw new Error("Mande /start para o bot primeiro.");
    await telegram(decifrar(canais.telegram.token), "sendMessage", { chat_id: canais.telegram.chat_id, text: texto });
  }
}
