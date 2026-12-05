"use server";

import { revalidatePath } from "next/cache";
import { assertSession } from "@/lib/auth";
import { cifrar, hashToken, novoToken } from "@/lib/cofre";
import { isDemo, repo } from "@/lib/data";
import { gerador } from "@/lib/ia";
import { CONFIG_VAZIA, PROVEDORES, type ProspeccaoConfig, type ProvedorIA } from "@/lib/prospeccao";
import { siteUrl } from "@/lib/site-url";

type Res = { ok: true } | { ok: false; error: string };

async function gravar(patch: Partial<ProspeccaoConfig>) {
  const r = repo();
  const { prospeccao } = await r.getSettings();
  await r.updateSettings({ prospeccao: { ...CONFIG_VAZIA, ...prospeccao, ...patch } });
  revalidatePath("/dashboard", "layout");
}

/** Testa a chave com um pedido mínimo e, se responder, guarda cifrada. */
export async function salvarChaveIA(input: { provedor: string; modelo: string; chave: string }): Promise<Res> {
  await assertSession();
  if (isDemo()) return { ok: false, error: "No demo não guardamos chaves. Instale o sistema para ligar a sua IA." };
  const p = PROVEDORES.find((x) => x.id === input.provedor);
  const chave = input.chave.trim();
  const modelo = input.modelo.trim() || p?.modelo || "";
  if (!p) return { ok: false, error: "Escolha o provedor." };
  if (chave.length < 12 || /\s/.test(chave)) return { ok: false, error: "Cole a chave inteira, sem espaços." };
  if (!/^[\w.:/-]{2,80}$/.test(modelo)) return { ok: false, error: "Confira o nome do modelo." };
  const api = { provedor: p.id as ProvedorIA, modelo, chave: cifrar(chave), final: chave.slice(-4) };
  try {
    const r = await gerador(api)('Responda só com este JSON: {"ok": true}');
    if (!/ok/i.test(r)) throw new Error("A IA respondeu, mas fora do formato esperado.");
  } catch (e) {
    return { ok: false, error: `Não consegui usar a chave: ${(e as Error).message.slice(0, 200)}` };
  }
  await gravar({ api, ia: "Chave de API" });
  return { ok: true };
}

export async function removerChaveIA(): Promise<Res> {
  await assertSession();
  await gravar({ api: null, automatica: false, ia: null });
  return { ok: true };
}

export async function definirAutomatica(ligada: boolean): Promise<Res> {
  await assertSession();
  const { prospeccao } = await repo().getSettings();
  if (ligada && !prospeccao?.api) return { ok: false, error: "Ligue a chave de API primeiro." };
  await gravar({ automatica: ligada });
  return { ok: true };
}

/** Novo endereço MCP. O token aparece só agora; o anterior para de funcionar. */
export async function gerarEnderecoMcp(): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  await assertSession();
  const base = await siteUrl();
  if (isDemo()) return { ok: true, url: `${base}/api/mcp/demo` };
  const token = novoToken();
  await gravar({ mcp: { hash: hashToken(token), criado_em: new Date().toISOString(), usado_em: null } });
  return { ok: true, url: `${base}/api/mcp/${token}` };
}

export async function revogarMcp(): Promise<Res> {
  await assertSession();
  await gravar({ mcp: null });
  return { ok: true };
}
