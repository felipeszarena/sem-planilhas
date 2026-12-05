/**
 * ICPs para pesquisa: recortes do cliente ideal. O perfil de "Meu negócio" é o geral;
 * cada ICP estreita quem procurar e, se quiser, o sinal, onde pesquisar e a abertura.
 * Campo vazio no ICP = usa o do perfil geral. Regras puras, sem I/O.
 */
import type { Perfil } from "./prospeccao.ts";

export interface Icp {
  id: string;
  nome: string;
  /** Quem procurar neste recorte (setor, porte, momento, região). */
  quem: string;
  sinal: string;
  onde: string;
  abertura: string;
}

export const MAX_ICPS = 8;
export const GERAL = "geral";
export const ICP_VAZIO: Icp = { id: "", nome: "", quem: "", sinal: "", onde: "", abertura: "" };

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

/** Lista salva ou vinda de arquivo: só campos conhecidos, com nome, sem id repetido, até MAX_ICPS. */
export function lerIcps(raw: unknown): Icp[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>([GERAL]);
  const out: Icp[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const t = (k: string, max = 600) => (typeof r[k] === "string" ? (r[k] as string).trim().slice(0, max) : "");
    const nome = t("nome", 60);
    if (!nome) continue;
    // Aceita também o formato do npx (clienteIdeal, fontes[]).
    const quem = t("quem") || t("clienteIdeal");
    const onde = t("onde") || (Array.isArray(r.fontes) ? r.fontes.filter((x) => typeof x === "string").join(". ").slice(0, 600) : "");
    const abertura = (t("abertura") || t("convite")).replace(/\bVi \{gatilho\}/, "Vi que a {empresa} {fato}").replace(/\{gatilho\}/g, "{fato}");
    let id = slug(t("id", 40) || nome) || "icp";
    for (let n = 2; ids.has(id); n++) id = `${slug(t("id", 40) || nome) || "icp"}-${n}`;
    ids.add(id);
    out.push({ id, nome, quem, sinal: t("sinal"), onde, abertura });
    if (out.length === MAX_ICPS) break;
  }
  return out;
}

/** Um ICP precisa dizer quem procurar; o resto pode herdar do geral. */
export const faltaNoIcp = (icp: Icp) => (!icp.nome.trim() ? "Dê um nome ao ICP." : !icp.quem.trim() ? `Diga quem procurar em “${icp.nome}”.` : null);

/** O perfil que a pesquisa usa: o geral, ou o geral estreitado pelo ICP. */
export function perfilDaPesquisa(geral: Perfil, icp: Icp | null): Perfil {
  if (!icp) return geral;
  const ou = (a: string, b: string) => (a.trim() ? a : b);
  return {
    vende: geral.vende,
    bom: icp.quem.trim() ? `${icp.quem} (recorte “${icp.nome}” de: ${geral.bom})`.slice(0, 600) : geral.bom,
    ruim: geral.ruim,
    sinal: ou(icp.sinal, geral.sinal),
    onde: ou(icp.onde, geral.onde),
    abertura: ou(icp.abertura, geral.abertura),
  };
}

/** Pedido de pesquisa em texto, igual para qualquer IA (app, npx ou MCP). */
export function briefDaPesquisa(geral: Perfil, icp: Icp | null): string {
  const p = perfilDaPesquisa(geral, icp);
  return [
    `Pesquisa ${icp ? `do ICP “${icp.nome}”` : "geral"}.`,
    `O que vendemos: ${p.vende}`,
    `Quem procurar: ${p.bom}`,
    p.ruim && `Quem evitar: ${p.ruim}`,
    `Sinal de que precisa agora: ${p.sinal}`,
    `Onde pesquisar: ${p.onde}`,
    "Regra de prova: cada empresa precisa de um fato recente com data e o link da fonte. Não invente empresa, pessoa nem link.",
  ].filter(Boolean).join("\n");
}

export const nomeDoIcp = (icps: Icp[], id: string | null | undefined) => (id ? icps.find((i) => i.id === id)?.nome ?? null : null);
