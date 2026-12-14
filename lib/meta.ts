/**
 * Meta do dia: quantas empresas pesquisar e abordar por dia. Uma meta só,
 * dividida entre as pesquisas agendadas e respeitada pelo alerta de abordagem.
 * Regras puras: `agora` sempre por parâmetro.
 */
import type { Prospect } from "./prospeccao.ts";
import { FUSO_PADRAO, relogio, type AlertaConfig, type RotinaPesquisa } from "./rotinas.ts";

export const META_PADRAO = 40;
export const META_MIN = 5;
export const META_MAX = 100;

export function lerMeta(v: unknown): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= META_MIN && n <= META_MAX ? n : META_PADRAO;
}

export interface Progresso { pesquisadas: number; abordadas: number }

/** O que já aconteceu hoje, no fuso da pessoa: empresas que entraram na base e empresas abordadas. */
export function progressoDoDia(ps: Prospect[], agora: number, fuso = FUSO_PADRAO): Progresso {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" });
  const dia = (iso: string | null | undefined) => (iso && !Number.isNaN(Date.parse(iso)) ? fmt.format(new Date(iso)) : "");
  const hoje = relogio(agora, fuso).data;
  return {
    pesquisadas: ps.filter((p) => dia(p.created_at) === hoje).length,
    abordadas: ps.filter((p) => p.status !== "fila" && dia(p.ultimo_toque) === hoje).length,
  };
}

export const faltamPesquisar = (meta: number, p: Progresso) => Math.max(0, meta - p.pesquisadas);
export const faltamAbordar = (meta: number, p: Progresso) => Math.max(0, meta - p.abordadas);

/** Divide a meta entre as pesquisas ativas (a sobra vai para as primeiras). As pausadas não mudam. */
export function dividirMeta(meta: number, rotinas: RotinaPesquisa[]): RotinaPesquisa[] {
  const ativas = rotinas.filter((r) => r.ativa);
  if (!ativas.length) return rotinas;
  const base = Math.floor(meta / ativas.length);
  let sobra = meta - base * ativas.length;
  return rotinas.map((r) => {
    if (!r.ativa) return r;
    const q = base + (sobra-- > 0 ? 1 : 0);
    return { ...r, quantas: Math.min(META_MAX, Math.max(1, q)) };
  });
}

/** Quantas empresas o alerta consegue mandar num dia, com a janela e o intervalo atuais. */
export function capacidadeDoAlerta(cfg: AlertaConfig): number {
  return Math.floor(((cfg.fim - cfg.inicio) * 60) / Math.max(10, cfg.intervaloMin)) * cfg.porAlerta;
}
