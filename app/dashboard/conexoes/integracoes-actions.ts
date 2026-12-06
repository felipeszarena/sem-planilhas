"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { assertSession } from "@/lib/auth";
import { cifrar } from "@/lib/cofre";
import { repo } from "@/lib/data";
import { hashToken, lerIntegracoes, LISTA_EVENTOS, MAX_TOKENS, MAX_WEBHOOKS, urlWebhookValida, type Evento, type Integracoes } from "@/lib/integracoes";
import { CONFIG_VAZIA } from "@/lib/prospeccao";
import { enviarWebhook } from "@/lib/webhooks";

type Res = { ok: true; segredo?: string; info?: string } | { ok: false; error: string };

async function ler(): Promise<Integracoes> {
  return lerIntegracoes((await repo().getSettings()).prospeccao?.integracoes);
}
async function gravar(i: Integracoes) {
  const r = repo();
  const s = await r.getSettings();
  await r.updateSettings({ prospeccao: { ...CONFIG_VAZIA, ...s.prospeccao, integracoes: i } });
  revalidatePath("/dashboard/conexoes");
}
const id = () => randomBytes(6).toString("hex");

/** Token de leitura da API v1. Aparece uma vez; só o hash fica salvo. */
export async function criarTokenApi(nome: string): Promise<Res> {
  await assertSession();
  const i = await ler();
  if (i.api.length >= MAX_TOKENS) return { ok: false, error: `Até ${MAX_TOKENS} tokens. Revogue um antes.` };
  const n = nome.trim().slice(0, 60) || "Sem nome";
  const token = `sp_${randomBytes(24).toString("base64url")}`;
  i.api.push({ id: id(), nome: n, hash: hashToken(token), final: token.slice(-4), criado_em: new Date().toISOString(), usado_em: null });
  await gravar(i);
  return { ok: true, segredo: token };
}

export async function revogarTokenApi(tokenId: string): Promise<Res> {
  await assertSession();
  const i = await ler();
  await gravar({ ...i, api: i.api.filter((t) => t.id !== tokenId) });
  return { ok: true };
}

const eventosValidos = (xs: unknown): Evento[] => (Array.isArray(xs) ? xs.filter((e): e is Evento => LISTA_EVENTOS.includes(e as Evento)) : []);

/** Novo webhook. O segredo da assinatura aparece uma vez. */
export async function criarWebhook(input: { url: string; eventos: string[] }): Promise<Res> {
  await assertSession();
  const url = urlWebhookValida(input.url);
  if (!url) return { ok: false, error: "Use um endereço https público (não vale localhost nem rede interna)." };
  const eventos = eventosValidos(input.eventos);
  if (!eventos.length) return { ok: false, error: "Escolha pelo menos um evento." };
  const i = await ler();
  if (i.webhooks.length >= MAX_WEBHOOKS) return { ok: false, error: `Até ${MAX_WEBHOOKS} webhooks.` };
  const segredo = `whsec_${randomBytes(24).toString("base64url")}`;
  i.webhooks.push({ id: id(), url, eventos, segredo: cifrar(segredo), ativo: true, ultimo: null });
  await gravar(i);
  return { ok: true, segredo };
}

export async function atualizarWebhook(webhookId: string, patch: { eventos?: string[]; ativo?: boolean }): Promise<Res> {
  await assertSession();
  const i = await ler();
  const eventos = patch.eventos ? eventosValidos(patch.eventos) : null;
  if (eventos && !eventos.length) return { ok: false, error: "Escolha pelo menos um evento." };
  await gravar({ ...i, webhooks: i.webhooks.map((w) => (w.id === webhookId ? { ...w, ...(eventos ? { eventos } : {}), ...(typeof patch.ativo === "boolean" ? { ativo: patch.ativo } : {}) } : w)) });
  return { ok: true };
}

export async function removerWebhook(webhookId: string): Promise<Res> {
  await assertSession();
  const i = await ler();
  await gravar({ ...i, webhooks: i.webhooks.filter((w) => w.id !== webhookId) });
  return { ok: true };
}

/** Manda um evento "teste" agora e guarda o resultado. */
export async function testarWebhook(webhookId: string): Promise<Res> {
  await assertSession();
  const i = await ler();
  const w = i.webhooks.find((x) => x.id === webhookId);
  if (!w) return { ok: false, error: "Webhook não encontrado." };
  const r = await enviarWebhook(w, "teste", { mensagem: "Teste do Sem Planilhas. Se você recebeu, está tudo certo." });
  const atual = await ler();
  await gravar({ ...atual, webhooks: atual.webhooks.map((x) => (x.id === webhookId ? { ...x, ultimo: { em: new Date().toISOString(), evento: "teste", ...r } } : x)) });
  return r.erro ? { ok: false, error: `O endereço ${r.status ? `respondeu ${r.status}` : `não respondeu (${r.erro})`}.` } : { ok: true, info: `Teste entregue (${r.status}).` };
}
