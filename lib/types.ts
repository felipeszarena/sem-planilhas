/**
 * Domínio do Sem Planilhas — tipos + regras puras (sem I/O).
 * Portado do sistema de origem, recortado para o fluxo comercial:
 * lead → proposta → contrato → recebimento.
 */

/* ── Funil ── */

/** Id da fase (`lib/funil.ts`). "ganho" e "perdido" são fixos; os outros vêm do funil da pessoa. */
export type LeadStage = string;

export const CLOSED_STAGES: LeadStage[] = ["ganho", "perdido"];

export type LeadSource = "prospeccao" | "formulario" | "indicacao" | "instagram" | "manual";

export const LEAD_SOURCES: { key: LeadSource; label: string }[] = [
  { key: "formulario", label: "Formulário" },
  { key: "prospeccao", label: "Prospecção" },
  { key: "indicacao", label: "Indicação" },
  { key: "instagram", label: "Redes sociais" },
  { key: "manual", label: "Manual" },
];

export function sourceLabel(source: string): string {
  return LEAD_SOURCES.find((s) => s.key === source)?.label ?? source;
}

export interface Lead {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  email: string | null;
  whatsapp: string | null;
  company: string | null;
  /** Serviço de interesse ("Identidade visual", "Ilustração editorial"…). */
  service: string | null;
  budget: string | null;
  message: string | null;
  source: LeadSource;
  stage: LeadStage;
  /** Valor estimado do negócio (R$). */
  value: number | null;
  notes: string | null;
  lost_reason: string | null;
  /** Chance de fechar (0–100); null = padrão da etapa (`lib/pipeline.ts`). */
  probabilidade?: number | null;
  /** AAAA-MM-DD. */
  fechamento_previsto?: string | null;
  proximo_passo?: string | null;
  /** AAAA-MM-DD — prazo do próximo passo. */
  proximo_passo_em?: string | null;
  /** Fase do pós-venda, para quem está em "ganho". */
  pos_venda?: string | null;
}

/* ── Timeline ── */

export type ActivityKind =
  | "stage"
  | "note"
  | "proposal"
  | "contract"
  | "payment"
  | "system";

export const ACTIVITY_KIND_LABELS: Record<ActivityKind, string> = {
  stage: "Funil",
  note: "Contato",
  proposal: "Proposta",
  contract: "Contrato",
  payment: "Pagamento",
  system: "Sistema",
};

export interface Activity {
  id: string;
  created_at: string;
  lead_id: string;
  kind: ActivityKind;
  text: string;
  author: string | null;
  /** Mudança de etapa (kind "stage"): de onde saiu e para onde foi. */
  from_stage?: LeadStage | null;
  to_stage?: LeadStage | null;
}

/* ── Temperatura + follow-up assistido ── */

export type LeadTemperature = "quente" | "morno" | "frio";

export const TEMPERATURES: {
  key: LeadTemperature;
  label: string;
  className: string;
}[] = [
  {
    key: "quente",
    label: "Quente",
    className: "border-warning/40 bg-warning/15 text-warning-text",
  },
  {
    key: "morno",
    label: "Morno",
    className: "border-info/40 bg-info/10 text-info-text",
  },
  {
    key: "frio",
    label: "Frio",
    className: "border-border/60 text-muted-foreground",
  },
];

export function temperatureMeta(key: LeadTemperature) {
  return TEMPERATURES.find((t) => t.key === key)!;
}

/**
 * Temperatura derivada do estágio + valor + recência do último movimento.
 * Nada é gravado — sempre leitura do estado real:
 * - quente: proposta/negociação na mesa, ou movimento ≤7 dias com valor;
 * - morno: movimento nos últimos 14 dias;
 * - frio: o resto. Ganho/perdido não têm temperatura (null).
 */
export function leadTemperature(
  lead: Pick<Lead, "stage" | "value">,
  lastTouch: number,
  now: number,
  /** Chance da fase (`lib/funil.ts`); sem ela, valem as fases do funil padrão. */
  chanceDaFase?: number
): LeadTemperature | null {
  if (CLOSED_STAGES.includes(lead.stage)) return null;
  const idleDays = Math.floor((now - lastTouch) / 864e5);
  if (chanceDaFase === undefined ? ["proposta", "negociacao"].includes(lead.stage) : chanceDaFase >= 50) return "quente";
  if (lead.value != null && idleDays <= 7) return "quente";
  if (idleDays <= 14) return "morno";
  return "frio";
}

/** Dias parado a partir dos quais o lead entra na fila "Responder hoje". */
export const STALL_DAYS = 5;

export function leadIdleDays(
  lead: Pick<Lead, "stage">,
  lastTouch: number,
  now: number
): number {
  if (CLOSED_STAGES.includes(lead.stage)) return 0;
  return Math.max(0, Math.floor((now - lastTouch) / 864e5));
}

/** Último movimento do lead: atividade mais recente ou a própria entrada. */
export function lastTouchOf(lead: Lead, activities: Activity[]): number {
  let last = new Date(lead.updated_at ?? lead.created_at).getTime();
  for (const a of activities) {
    if (a.lead_id !== lead.id) continue;
    const t = new Date(a.created_at).getTime();
    if (t > last) last = t;
  }
  return last;
}

/* ── Propostas ── */

export type ScopeFlex = "fixo" | "negociavel" | "removivel";

export const SCOPE_FLEX: { key: ScopeFlex; label: string; hint: string }[] = [
  { key: "fixo", label: "Fixo", hint: "essencial — não sai do escopo" },
  { key: "negociavel", label: "Negociável", hint: "formato/volume ajustável" },
  { key: "removivel", label: "Removível", hint: "pode sair para caber no orçamento" },
];

export function scopeFlexClass(flex: string): string {
  switch (flex) {
    case "negociavel":
      return "border-info/40 bg-info/10 text-info-text";
    case "removivel":
      return "border-warning/40 bg-warning/10 text-warning-text";
    default:
      return "";
  }
}

export interface ProposalScopeItem {
  name: string;
  description?: string;
  price: number;
  flex: ScopeFlex;
}

export interface ProposalResult {
  value: string;
  label: string;
  detail?: string;
}

export type ProposalStatus = "draft" | "sent" | "accepted" | "declined";

export const PROPOSAL_STATUSES: { key: ProposalStatus; label: string }[] = [
  { key: "draft", label: "Rascunho" },
  { key: "sent", label: "Enviada" },
  { key: "accepted", label: "Aceita" },
  { key: "declined", label: "Recusada" },
];

export function proposalStatusLabel(status: string): string {
  return PROPOSAL_STATUSES.find((s) => s.key === status)?.label ?? status;
}

export function proposalStatusClass(status: string, expired = false): string {
  if (status === "accepted")
    return "border-success/40 bg-success/10 text-success-text";
  if (status === "declined" || expired)
    return "border-danger/40 bg-danger/10 text-danger-text";
  if (status === "sent") return "border-info/40 bg-info/10 text-info-text";
  return "";
}

export interface Proposal {
  id: string;
  created_at: string;
  updated_at: string;
  token: string;
  lead_id: string | null;
  title: string;
  status: ProposalStatus;
  style: "criativa" | "formal";
  intro: string | null;
  results: ProposalResult[];
  scope: ProposalScopeItem[];
  valid_until: string | null;
  notes: string | null;
  /** Índices dos itens removíveis que o cliente tirou no aceite. */
  removed: number[];
  sent_at: string | null;
  accepted_at: string | null;
  signer_name: string | null;
  signer_email: string | null;
  view_count: number;
  viewed_at: string | null;
}

export function proposalTotal(p: Pick<Proposal, "scope">): number {
  return p.scope.reduce((sum, item) => sum + item.price, 0);
}

/** Total descontando os itens removidos no aceite. */
export function proposalAcceptedTotal(
  p: Pick<Proposal, "scope" | "removed">
): number {
  const removed = new Set(p.removed ?? []);
  return p.scope.reduce(
    (sum, item, i) => (removed.has(i) ? sum : sum + item.price),
    0
  );
}

export function proposalExpired(p: Proposal, now: number): boolean {
  return (
    p.status !== "accepted" &&
    p.valid_until != null &&
    new Date(p.valid_until).getTime() + 864e5 < now
  );
}

/** Sanitiza o escopo vindo do cliente (editor ou API pública). */
export function parseScope(v: unknown): ProposalScopeItem[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 30)
    .map((s: Record<string, unknown>) => ({
      name: typeof s?.name === "string" ? s.name.trim().slice(0, 200) : "",
      description:
        typeof s?.description === "string" && s.description.trim()
          ? s.description.trim().slice(0, 600)
          : undefined,
      price:
        typeof s?.price === "number" && Number.isFinite(s.price)
          ? Math.max(0, Math.round(s.price))
          : 0,
      flex: SCOPE_FLEX.some((f) => f.key === s?.flex)
        ? (s.flex as ScopeFlex)
        : "fixo",
    }))
    .filter((s) => s.name);
}

export function parseResults(v: unknown): ProposalResult[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 8)
    .map((r: Record<string, unknown>) => ({
      value: typeof r?.value === "string" ? r.value.trim().slice(0, 40) : "",
      label: typeof r?.label === "string" ? r.label.trim().slice(0, 120) : "",
      detail:
        typeof r?.detail === "string" && r.detail.trim()
          ? r.detail.trim().slice(0, 300)
          : undefined,
    }))
    .filter((r) => r.value && r.label);
}

/* ── Contratos ── */

export type ContractStatus = "draft" | "sent" | "signed" | "cancelled";

export const CONTRACT_STATUSES: { key: ContractStatus; label: string }[] = [
  { key: "draft", label: "Rascunho" },
  { key: "sent", label: "Aguardando assinatura" },
  { key: "signed", label: "Assinado" },
  { key: "cancelled", label: "Cancelado" },
];

export function contractStatusLabel(status: string): string {
  return CONTRACT_STATUSES.find((s) => s.key === status)?.label ?? status;
}

export function contractStatusClass(status: string): string {
  switch (status) {
    case "signed":
      return "border-success/40 bg-success/10 text-success-text";
    case "sent":
      return "border-info/40 bg-info/10 text-info-text";
    case "cancelled":
      return "border-danger/40 bg-danger/10 text-danger-text";
    default:
      return "";
  }
}

export interface ContractClause {
  title: string;
  body: string;
}

export function parseClauses(v: unknown): ContractClause[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 40)
    .map((c: Record<string, unknown>) => ({
      title: typeof c?.title === "string" ? c.title.trim().slice(0, 200) : "",
      body: typeof c?.body === "string" ? c.body.trim().slice(0, 4000) : "",
    }))
    .filter((c) => c.title || c.body);
}

/** CPF/CNPJ (Brasil) e NIF (Portugal) — mesmo suporte do sistema de origem. */
export const SIGNER_DOC_TYPES = ["CPF", "CNPJ", "NIF", "Outro"] as const;
export type SignerDocType = (typeof SIGNER_DOC_TYPES)[number];

export interface Contract {
  id: string;
  created_at: string;
  updated_at: string;
  token: string;
  lead_id: string | null;
  proposal_id: string | null;
  title: string;
  template: string | null;
  clauses: ContractClause[];
  value: number | null;
  status: ContractStatus;
  sent_at: string | null;
  signed_at: string | null;
  signer_name: string | null;
  signer_doc_type: string | null;
  signer_doc: string | null;
  signer_address: string | null;
  view_count: number;
  /** SHA-256 do que foi assinado (`lib/contract-hash.ts`), gravado na assinatura. */
  content_hash?: string | null;
}

/* ── Pedidos de revisão (cliente, por cláusula) ── */

export type RevisionStatus = "aberta" | "resolvida";

export interface ContractRevision {
  id: string;
  created_at: string;
  contract_id: string;
  /** Índice da cláusula no momento do pedido (0 = 1ª). */
  clause_index: number;
  clause_title: string;
  request: string;
  requester: string;
  status: RevisionStatus;
  resolved_at: string | null;
}

/* ── Recebimentos ── */

export type ReceivableStatus = "pendente" | "pago" | "cancelado";

export interface Receivable {
  id: string;
  created_at: string;
  lead_id: string | null;
  contract_id: string | null;
  description: string;
  amount: number;
  due_date: string;
  status: ReceivableStatus;
  paid_at: string | null;
  /** Pix copia-e-cola ou link de checkout. */
  payment_url: string | null;
  /** Último lembrete de vencimento enviado ao cliente. */
  reminded_at?: string | null;
}

export function receivableOverdue(r: Receivable, now: number): boolean {
  return (
    r.status === "pendente" && new Date(r.due_date).getTime() + 864e5 < now
  );
}

export function receivableStatusLabel(r: Receivable, now: number): string {
  if (r.status === "pago") return "Pago";
  if (r.status === "cancelado") return "Cancelado";
  return receivableOverdue(r, now) ? "Vencido" : "A receber";
}

export function receivableStatusClass(r: Receivable, now: number): string {
  if (r.status === "pago") return "border-success/40 bg-success/10 text-success-text";
  if (r.status === "cancelado") return "border-border/60 text-muted-foreground";
  if (receivableOverdue(r, now))
    return "border-danger/40 bg-danger/10 text-danger-text";
  return "border-warning/40 bg-warning/10 text-warning-text";
}

/** Planos de parcelamento oferecidos ao gerar recebimentos do contrato. */
export const INSTALLMENT_PLANS: {
  key: string;
  label: string;
  split: number[];
  /** Dias entre parcelas. */
  every: number;
}[] = [
  { key: "avista", label: "À vista", split: [1], every: 0 },
  { key: "50-50", label: "50% entrada + 50% entrega", split: [0.5, 0.5], every: 30 },
  { key: "40-30-30", label: "40 / 30 / 30", split: [0.4, 0.3, 0.3], every: 30 },
  { key: "3x", label: "3x mensais iguais", split: [1 / 3, 1 / 3, 1 / 3], every: 30 },
];

/* ── Configurações do estúdio ── */

export interface StudioSettings {
  id: string;
  /** Nome público do estúdio (cabeçalho das páginas públicas). */
  studio_name: string;
  legal_name: string;
  tax_id: string;
  address: string;
  email: string;
  whatsapp: string;
  signer_name: string;
  signer_role: string;
  logo_url: string | null;
  /** Cor de destaque das páginas públicas (hex). */
  accent: string;
  /** Nomes de fase do funil antigo; só para quem ainda não salvou um `funil`. */
  stage_labels: Record<string, string>;
  funil: import("./funil").Funil | null;
  /** Serviços oferecidos — alimentam o formulário público. */
  services: string[];
  onboarded: boolean;
  /** Lembrar o cliente do vencimento das parcelas por e-mail. */
  reminders: boolean;
  /** Cliente ideal e conexões (`lib/prospeccao.ts`). */
  prospeccao: import("./prospeccao").ProspeccaoConfig | null;
}

export const DEFAULT_SETTINGS: StudioSettings = {
  id: "studio",
  studio_name: "Seu Estúdio",
  legal_name: "",
  tax_id: "",
  address: "",
  email: "",
  whatsapp: "",
  signer_name: "",
  signer_role: "Sócio(a)",
  logo_url: null,
  accent: "#8E90A1",
  stage_labels: {},
  funil: null,
  services: ["Identidade visual", "Site", "Ilustração", "Direção de arte"],
  onboarded: false,
  reminders: true,
  prospeccao: null,
};

export function isHexColor(v: unknown): v is string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
}

/* ── Formatação ── */

export const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

export function daysAgoLabel(iso: string, now: number): string {
  const d = Math.floor((now - new Date(iso).getTime()) / 864e5);
  if (d <= 0) return "hoje";
  if (d === 1) return "ontem";
  return `há ${d} dias`;
}
