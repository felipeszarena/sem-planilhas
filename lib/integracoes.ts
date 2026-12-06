/**
 * Integrações: API v1 de leitura (para dashboards e sistemas internos) e
 * webhooks de saída (avisos para o OS, n8n, Zapier…). Regras puras: o que
 * cada recurso expõe, os eventos, a assinatura dos webhooks. Sem I/O.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Prospect } from "./prospeccao.ts";
import { proposalAcceptedTotal, proposalTotal, type Contract, type Lead, type Proposal, type Receivable } from "./types.ts";

export interface TokenApi { id: string; nome: string; hash: string; final: string; criado_em: string; usado_em?: string | null }
export interface Webhook {
  id: string;
  url: string;
  eventos: Evento[];
  /** Segredo da assinatura, cifrado (lib/cofre). */
  segredo: string;
  ativo: boolean;
  ultimo?: { em: string; evento: string; status: number | null; erro: string | null } | null;
}
export interface Integracoes { api: TokenApi[]; webhooks: Webhook[] }

import { EVENTOS, type Evento } from "./eventos.ts";
export { EVENTOS, LISTA_EVENTOS, type Evento } from "./eventos.ts";
export const MAX_TOKENS = 10;
export const MAX_WEBHOOKS = 10;

export function lerIntegracoes(raw: unknown): Integracoes {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const api = (Array.isArray(r.api) ? r.api : []).filter((t): t is TokenApi => !!t && typeof t === "object" && typeof (t as TokenApi).hash === "string" && typeof (t as TokenApi).id === "string").slice(0, MAX_TOKENS);
  const webhooks = (Array.isArray(r.webhooks) ? r.webhooks : [])
    .filter((w): w is Webhook => !!w && typeof w === "object" && typeof (w as Webhook).url === "string" && typeof (w as Webhook).segredo === "string")
    .map((w) => ({ ...w, eventos: (Array.isArray(w.eventos) ? w.eventos : []).filter((e): e is Evento => e in EVENTOS), ativo: w.ativo !== false }))
    .slice(0, MAX_WEBHOOKS);
  return { api, webhooks };
}

/** Endereço de webhook aceito: https, sem credencial embutida, sem rede interna. */
export function urlWebhookValida(v: string): string | null {
  let u: URL;
  try { u = new URL(v.trim()); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.startsWith("[")) return null;
  return u.toString();
}

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
/** O token confere com algum salvo? Devolve qual. Comparação em tempo constante. */
export function tokenDaApi(tokens: TokenApi[], recebido: string): TokenApi | null {
  if (!recebido) return null;
  const h = Buffer.from(hashToken(recebido));
  return tokens.find((t) => { const s = Buffer.from(t.hash); return s.length === h.length && timingSafeEqual(s, h); }) ?? null;
}

/** Assinatura do corpo: `sha256=<hex>` no cabeçalho X-Sem-Planilhas-Assinatura. */
export const assinarCorpo = (segredo: string, corpo: string) => `sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`;

export function verificarAssinatura(segredo: string, corpo: string, cabecalho: string | null): boolean {
  if (!cabecalho) return false;
  const a = Buffer.from(assinarCorpo(segredo, corpo)), b = Buffer.from(cabecalho);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ── O que cada recurso expõe ────────────────────────────────────────────
// Nunca sai: o token dos links públicos (dá acesso à proposta/contrato),
// CPF/CNPJ e endereço de quem assinou, notas internas das fichas.

export const empresaApi = (p: Prospect) => ({
  id: p.id, criada_em: p.created_at, empresa: p.empresa, contato: p.contato, cargo: p.cargo, email: p.email, linkedin: p.linkedin, site: p.site,
  fato: p.fato, fato_em: p.fato_em, fonte: p.fonte, fonte_url: p.fonte_url, combina: p.combina, nota: p.nota,
  etapa: p.status, prioridade: p.qualificada, icp: p.icp, ultimo_contato: p.ultimo_toque, retomadas: p.retomadas, motivo_descarte: p.motivo, lead_id: p.lead_id,
});

export const leadApi = (l: Lead) => ({
  id: l.id, criado_em: l.created_at, atualizado_em: l.updated_at, nome: l.name, email: l.email, whatsapp: l.whatsapp, empresa: l.company,
  servico: l.service, orcamento: l.budget, origem: l.source, fase: l.stage, valor: l.value, motivo_perda: l.lost_reason,
  probabilidade: l.probabilidade ?? null, fechamento_previsto: l.fechamento_previsto ?? null, proximo_passo: l.proximo_passo ?? null, proximo_passo_em: l.proximo_passo_em ?? null,
});


export const propostaApi = (p: Proposal) => ({
  id: p.id, criada_em: p.created_at, atualizada_em: p.updated_at, lead_id: p.lead_id, titulo: p.title, status: p.status,
  total: p.status === "accepted" ? proposalAcceptedTotal(p) : proposalTotal(p), valida_ate: p.valid_until, enviada_em: p.sent_at, aceita_em: p.accepted_at, aceita_por: p.signer_name, visualizacoes: p.view_count, vista_em: p.viewed_at,
});

export const contratoApi = (c: Contract) => ({
  id: c.id, criado_em: c.created_at, atualizado_em: c.updated_at, lead_id: c.lead_id, proposta_id: c.proposal_id, titulo: c.title,
  status: c.status, valor: c.value, enviado_em: c.sent_at, assinado_em: c.signed_at, assinado_por: c.signer_name, codigo_verificacao: c.content_hash ?? null,
});

export const recebimentoApi = (r: Receivable) => ({
  id: r.id, criado_em: r.created_at, lead_id: r.lead_id, contrato_id: r.contract_id, descricao: r.description, valor: r.amount,
  vencimento: r.due_date, status: r.status, pago_em: r.paid_at,
});

/** Números do momento, para um painel. `agora` por parâmetro. */
export function numeros(d: { prospects: Prospect[]; leads: Lead[]; proposals: Proposal[]; contracts: Contract[]; receivables: Receivable[] }, agora: number) {
  const dia = new Date(agora).toISOString().slice(0, 10);
  const mes = dia.slice(0, 7);
  const conta = <T,>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length;
  const soma = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);
  return {
    gerado_em: new Date(agora).toISOString(),
    prospeccao: {
      na_fila: conta(d.prospects, (p) => p.status === "fila"),
      abordadas: conta(d.prospects, (p) => p.status === "abordada"),
      responderam: conta(d.prospects, (p) => p.status === "respondeu" || p.status === "lead"),
      viraram_lead: conta(d.prospects, (p) => p.status === "lead"),
      novas_hoje: conta(d.prospects, (p) => p.created_at.slice(0, 10) === dia),
      abordadas_hoje: conta(d.prospects, (p) => p.status !== "fila" && (p.ultimo_toque ?? "").slice(0, 10) === dia),
    },
    funil: {
      leads_abertos: conta(d.leads, (l) => l.stage !== "ganho" && l.stage !== "perdido"),
      valor_aberto: soma(d.leads.filter((l) => l.stage !== "ganho" && l.stage !== "perdido"), (l) => l.value ?? 0),
      ganhos: conta(d.leads, (l) => l.stage === "ganho"),
      perdidos: conta(d.leads, (l) => l.stage === "perdido"),
    },
    propostas: { enviadas: conta(d.proposals, (p) => p.status === "sent"), aceitas: conta(d.proposals, (p) => p.status === "accepted"), recusadas: conta(d.proposals, (p) => p.status === "declined") },
    contratos: { aguardando_assinatura: conta(d.contracts, (c) => c.status === "sent"), assinados: conta(d.contracts, (c) => c.status === "signed") },
    recebimentos: {
      a_receber: soma(d.receivables.filter((r) => r.status !== "pago" && r.status !== "cancelado"), (r) => r.amount),
      vencido: soma(d.receivables.filter((r) => r.status !== "pago" && r.status !== "cancelado" && r.due_date.slice(0, 10) < dia), (r) => r.amount),
      recebido_no_mes: soma(d.receivables.filter((r) => r.status === "pago" && (r.paid_at ?? "").slice(0, 7) === mes), (r) => r.amount),
    },
  };
}

/** Lista com filtros comuns e paginação simples. */
export function paginar<T extends Record<string, unknown>>(xs: T[], q: URLSearchParams, campoData: keyof T): { dados: T[]; total: number; proximo: number | null } {
  const desde = q.get("desde");
  const filtrados = desde ? xs.filter((x) => String(x[campoData] ?? "") >= desde) : xs;
  const limite = Math.max(1, Math.min(500, Number(q.get("limite")) || 100));
  const de = Math.max(0, Number(q.get("de")) || 0);
  const dados = filtrados.slice(de, de + limite);
  return { dados, total: filtrados.length, proximo: de + limite < filtrados.length ? de + limite : null };
}
