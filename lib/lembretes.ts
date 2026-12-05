/**
 * Lembrete de vencimento das parcelas (regra pura; o envio fica em
 * `app/api/cron/lembretes`). O cron roda uma vez por dia e só manda nos
 * marcos abaixo, no máximo um e-mail por parcela por dia.
 */

import type { Receivable } from "./types.ts";
import { diaLocal, diasAte, paraDia } from "./dias.ts";

/** Dias até o vencimento em que o cliente recebe o lembrete (negativo = atraso). */
export const MARCOS_LEMBRETE = [3, 0, -3, -7] as const;

export type MomentoLembrete = "antes" | "hoje" | "atrasado";

export interface LembreteDevido {
  momento: MomentoLembrete;
  /** Dias até o vencimento (negativo = venceu há N dias). */
  dias: number;
}

/** Lembrete que a parcela deve receber hoje, ou null. */
export function lembreteDevido(
  r: Pick<Receivable, "status" | "due_date" | "reminded_at">,
  agora: number
): LembreteDevido | null {
  if (r.status !== "pendente") return null;
  const dias = diasAte(r.due_date, agora);
  if (dias === null || !(MARCOS_LEMBRETE as readonly number[]).includes(dias)) return null;
  if (r.reminded_at && paraDia(r.reminded_at) === diaLocal(agora)) return null;
  return { momento: dias > 0 ? "antes" : dias === 0 ? "hoje" : "atrasado", dias };
}

/** Título do e-mail de lembrete. */
export function tituloLembrete(l: LembreteDevido): string {
  if (l.momento === "hoje") return "Sua parcela vence hoje";
  if (l.momento === "antes") return `Sua parcela vence em ${l.dias} ${l.dias === 1 ? "dia" : "dias"}`;
  return `Sua parcela venceu há ${-l.dias} ${l.dias === -1 ? "dia" : "dias"}`;
}
