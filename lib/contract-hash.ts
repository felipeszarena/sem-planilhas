import { createHash } from "node:crypto";
import type { Contract, StudioSettings } from "./types.ts";

/**
 * Hash SHA-256 do que foi assinado — adaptado do sistema de origem
 * (`lib/contract-hash.ts`). Gravado no ato da assinatura (`content_hash`)
 * e recalculado no painel: se o título, o valor, as cláusulas ou os dados
 * da contratada mudaram depois, o hash não bate e o painel avisa.
 *
 * Entra só o que as partes acordam, não o que o assinante preenche.
 * Só no servidor (usa node:crypto).
 */
export function contractContentHash(
  contract: Pick<Contract, "title" | "value" | "clauses">,
  studio: Pick<StudioSettings, "legal_name" | "studio_name" | "tax_id">
): string {
  const canonical = JSON.stringify({
    v: 1,
    titulo: contract.title,
    contratada: { nome: studio.legal_name || studio.studio_name, documento: studio.tax_id },
    valor: contract.value ?? null,
    clausulas: (contract.clauses ?? []).map((c) => [c.title, c.body]),
  });
  return createHash("sha256").update(canonical).digest("hex");
}

/** O conteúdo atual ainda é o assinado? null quando não há hash gravado. */
export function hashConfere(
  contract: Pick<Contract, "title" | "value" | "clauses" | "content_hash">,
  studio: Pick<StudioSettings, "legal_name" | "studio_name" | "tax_id">
): boolean | null {
  if (!contract.content_hash) return null;
  return contractContentHash(contract, studio) === contract.content_hash;
}

/** Hash curto para exibir (o completo fica no banco e no title). */
export const shortHash = (hash: string) => `${hash.slice(0, 8)}…${hash.slice(-8)}`;
