import type { Activity, Contract, Lead, Receivable } from "@/lib/types";
import { lastTouchOf, receivableOverdue } from "@/lib/types";

/** Cliente = lead ganho ou com contrato assinado. Números derivados, nada gravado. */
export interface ClientRow {
  lead: Lead;
  contracted: number;
  received: number;
  pending: number;
  overdue: number;
  contracts: number;
  lastTouch: number;
}

export function buildClients(
  leads: Lead[],
  contracts: Contract[],
  receivables: Receivable[],
  activities: Activity[],
  now: number
): ClientRow[] {
  const signedBy = new Set(contracts.filter((c) => c.status === "signed").map((c) => c.lead_id));
  return leads
    .filter((l) => l.stage === "ganho" || signedBy.has(l.id))
    .map((lead) => {
      const cs = contracts.filter((c) => c.lead_id === lead.id && c.status === "signed");
      const rs = receivables.filter((r) => r.lead_id === lead.id && r.status !== "cancelado");
      return {
        lead,
        contracted: cs.reduce((s, c) => s + (c.value ?? 0), 0),
        received: rs.filter((r) => r.status === "pago").reduce((s, r) => s + r.amount, 0),
        pending: rs.filter((r) => r.status === "pendente").reduce((s, r) => s + r.amount, 0),
        overdue: rs.filter((r) => receivableOverdue(r, now)).length,
        contracts: cs.length,
        lastTouch: lastTouchOf(lead, activities),
      };
    })
    .sort((a, b) => b.lastTouch - a.lastTouch);
}
