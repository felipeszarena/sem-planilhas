"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { assertSession } from "@/lib/auth";
import { telegram, testarCanal } from "@/lib/canais";
import { cifrar, decifrar } from "@/lib/cofre";
import { isDemo, repo } from "@/lib/data";
import { CONFIG_VAZIA, type ProspeccaoConfig } from "@/lib/prospeccao";
import { dividirMeta, lerMeta } from "@/lib/meta";
import { lerResumo } from "@/lib/resumo";
import { enviarResumo } from "@/lib/resumo-enviar";
import { fusoValido, lerAlerta, lerRotinas, type RotinaPesquisa } from "@/lib/rotinas";
import { tique } from "@/lib/rotinas-rodar";
import { siteUrl } from "@/lib/site-url";

type Res = { ok: true; info?: string } | { ok: false; error: string };

async function cfg(): Promise<ProspeccaoConfig> {
  return { ...CONFIG_VAZIA, ...(await repo().getSettings()).prospeccao };
}
async function gravar(patch: Partial<ProspeccaoConfig>) {
  await repo().updateSettings({ prospeccao: { ...(await cfg()), ...patch } });
  revalidatePath("/dashboard", "layout");
}

/** Resumo diário por e-mail: liga, desliga e escolhe a hora. */
export async function salvarResumo(raw: unknown): Promise<Res> {
  await assertSession();
  const resumo = lerResumo(raw);
  await gravar({ resumo });
  return { ok: true, info: resumo.ativo ? `Resumo diário ligado, a partir das ${resumo.hora}h.` : "Resumo diário desligado." };
}

/** Manda o resumo de ontem agora, para conferir. */
export async function mandarResumoAgora(): Promise<Res> {
  await assertSession();
  if (isDemo()) return { ok: false, error: "No demo não enviamos e-mail. Instale o sistema e ligue o Resend." };
  const r = await enviarResumo(await siteUrl());
  return r.ok ? { ok: true, info: `Resumo enviado para ${r.para}.` } : r;
}

/** Meta do dia. Com `dividir`, reparte a meta entre as pesquisas ativas. */
export async function salvarMeta(valor: number, dividir: boolean): Promise<Res & { rotinas?: RotinaPesquisa[] }> {
  await assertSession();
  const meta = lerMeta(valor);
  const c = await cfg();
  const rotinas = dividir ? dividirMeta(meta, lerRotinas(c.rotinas)) : undefined;
  await gravar({ meta, ...(rotinas ? { rotinas } : {}) });
  return { ok: true, info: `Meta de ${meta} por dia salva.`, rotinas };
}

export async function salvarRotinas(raw: unknown): Promise<Res> {
  await assertSession();
  const c = await cfg();
  // Rotina nova (ou com outra hora) ganha a data de criação; as que não mudaram mantêm a sua.
  const antes = new Map(lerRotinas(c.rotinas).map((r) => [r.id, r]));
  const agora = new Date().toISOString();
  const rotinas = lerRotinas(raw).map((r) => { const a = antes.get(r.id); return { ...r, criada_em: a && a.hora === r.hora ? (a.criada_em ?? r.criada_em) : agora }; });
  if (rotinas.some((r) => r.ativa && r.executor === "api") && !c.api) return { ok: false, error: "Rotinas pela chave de API precisam da chave ligada em Conexões." };
  await gravar({ rotinas, automatica: false });
  return { ok: true };
}

export async function salvarAlerta(raw: unknown): Promise<Res> {
  await assertSession();
  const alerta = lerAlerta(raw);
  const c = await cfg();
  if (alerta.ativo && alerta.canal === "discord" && !c.canais?.discord) return { ok: false, error: "Ligue o Discord antes." };
  if (alerta.ativo && alerta.canal === "telegram" && !c.canais?.telegram?.chat_id) return { ok: false, error: "Ligue o Telegram antes." };
  await gravar({ alerta });
  return { ok: true };
}

export async function ligarDiscord(webhook: string): Promise<Res> {
  await assertSession();
  if (isDemo()) return { ok: false, error: "No demo não ligamos canais. Instale o sistema para receber alertas." };
  const url = webhook.trim();
  if (!/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(url)) return { ok: false, error: "Cole o endereço do webhook do canal (Editar canal › Integrações › Webhooks)." };
  const c = await cfg();
  const canais = { ...c.canais, discord: { webhook: cifrar(url), final: url.slice(-4) } };
  try {
    await testarCanal("discord", canais);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  await gravar({ canais, alerta: { ...lerAlerta(c.alerta), canal: "discord" } });
  return { ok: true, info: "Discord ligado. Mandamos uma mensagem de teste no canal." };
}

/** Liga o bot: confere o token, aponta o webhook para cá e devolve o link de vínculo. */
export async function ligarTelegram(tokenBot: string): Promise<Res & { link?: string }> {
  await assertSession();
  if (isDemo()) return { ok: false, error: "No demo não ligamos canais. Instale o sistema para receber alertas." };
  const token = tokenBot.trim();
  if (!/^\d+:[\w-]{30,}$/.test(token)) return { ok: false, error: "Cole o token que o @BotFather entregou." };
  const base = await siteUrl();
  if (!base.startsWith("https://")) return { ok: false, error: "O Telegram só fala com endereço https: ligue depois de publicar o sistema." };
  try {
    const eu = await telegram<{ username: string }>(token, "getMe", {});
    const segredo = randomBytes(24).toString("hex");
    await telegram(token, "setWebhook", { url: `${base}/api/telegram`, secret_token: segredo, allowed_updates: ["message", "callback_query"] });
    const vinculo = randomBytes(6).toString("hex");
    const c = await cfg();
    await gravar({ canais: { ...c.canais, telegram: { token: cifrar(token), bot: eu.username, segredo: cifrar(segredo), chat_id: null, vinculo } }, alerta: { ...lerAlerta(c.alerta), canal: "telegram" } });
    return { ok: true, link: `https://t.me/${eu.username}?start=${vinculo}`, info: "Bot ligado. Abra o link e toque em Começar para ligar a sua conversa." };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function desligarCanal(canal: "discord" | "telegram"): Promise<Res> {
  await assertSession();
  const c = await cfg();
  if (canal === "telegram" && c.canais?.telegram) await telegram(decifrar(c.canais.telegram.token), "deleteWebhook", {}).catch(() => {});
  const alerta = lerAlerta(c.alerta);
  await gravar({ canais: { ...c.canais, [canal]: null }, alerta: alerta.canal === canal ? { ...alerta, ativo: false, canal: null } : alerta });
  return { ok: true };
}

export async function testarAlerta(canal: "discord" | "telegram"): Promise<Res> {
  await assertSession();
  const c = await cfg();
  try {
    await testarCanal(canal, c.canais ?? {});
    return { ok: true, info: "Mensagem de teste enviada." };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Roda o agendador uma vez agora (o que estiver devido). */
export async function rodarAgora(): Promise<Res> {
  await assertSession();
  if (isDemo()) return { ok: false, error: "No demo o agendador não roda." };
  const t = await tique(await siteUrl());
  const p = t.pesquisas.map((x) => (x.ok ? `${x.novas} empresas` : x.erro)).join("; ");
  return { ok: true, info: [p && `Pesquisas: ${p}`, `Alertas enviados: ${t.alertas}`, t.retomadas ? `retomadas: ${t.retomadas}` : "", t.erroAlerta ?? ""].filter(Boolean).join(" · ") };
}

export async function salvarFuso(fuso: string): Promise<Res> {
  await assertSession();
  if (!fusoValido(fuso)) return { ok: false, error: "Fuso inválido." };
  await gravar({ fuso });
  return { ok: true };
}
