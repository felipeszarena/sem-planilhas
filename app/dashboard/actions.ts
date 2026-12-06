"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertSession } from "@/lib/auth";
import { repo } from "@/lib/data";
import { emailLayout, mailConfigured, sendEmail } from "@/lib/mailer";
import { sugerirParcelas } from "@/lib/parcelas";
import { sanitizarPipeline } from "@/lib/pipeline";
import { destinoDoGatilho, faseDoLead, faseValida, lerFunil, nomeDaFase } from "@/lib/funil";
import { siteUrl } from "@/lib/site-url";
import { emitir } from "@/lib/webhooks";
import { leadApi, recebimentoApi } from "@/lib/integracoes";
import {
  contractTemplate,
  fillClauses,
  PROPOSAL_TEMPLATES,
} from "@/lib/templates";
import {
  brl,
  INSTALLMENT_PLANS,
  isHexColor,
  LEAD_SOURCES,
  parseClauses,
  parseResults,
  parseScope,
  proposalAcceptedTotal,
  proposalTotal,
  type Activity,
  type ActivityKind,
  type Lead,
  type LeadSource,
  type LeadStage,
  type StudioSettings,
} from "@/lib/types";

/**
 * Mutações do dashboard. Toda action revalida a sessão (o layout não
 * protege chamadas diretas) e registra o evento na timeline do lead.
 */

export interface ActionResult {
  ok: boolean;
  error?: string;
  /** E-mail realmente enviado (false = Resend não configurado). */
  emailed?: boolean;
  url?: string;
}

const str = (v: FormDataEntryValue | null, max = 500) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

const money = (v: FormDataEntryValue | null): number | null => {
  if (typeof v !== "string" || !v.trim()) return null;
  const n = Number(v.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

async function log(
  leadId: string | null,
  kind: ActivityKind,
  text: string,
  author: string | null = "Você",
  extra: Pick<Activity, "from_stage" | "to_stage"> = {}
) {
  if (!leadId) return;
  await repo().addActivity({ lead_id: leadId, kind, text, author, ...extra });
}

/**
 * Muda a etapa e registra de onde para onde — a timeline é a base da taxa
 * de ganho e dos dias para fechar (`lib/pipeline.ts`).
 */
async function changeStage(
  lead: Lead,
  stage: LeadStage,
  patch: Partial<Lead> = {},
  note?: string
) {
  const r = repo();
  const settings = await r.getSettings();
  await r.updateLead(lead.id, { ...patch, stage });
  await log(
    lead.id,
    "stage",
    `Movido para ${nomeDaFase(lerFunil(settings), stage)}${note ? `: ${note}` : ""}`,
    "Você",
    { from_stage: faseDoLead(lerFunil(settings), lead.stage), to_stage: stage }
  );
}

function done(): ActionResult {
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

/* ── Leads ── */

export async function createLead(form: FormData): Promise<ActionResult> {
  await assertSession();
  const name = str(form.get("name"), 120);
  if (!name) return { ok: false, error: "Nome é obrigatório" };
  const stage = form.get("stage");
  const funil = lerFunil(await repo().getSettings());
  const source = form.get("source");
  const lead = await repo().createLead({
    name,
    email: str(form.get("email"), 200),
    whatsapp: str(form.get("whatsapp"), 40),
    company: str(form.get("company"), 120),
    service: str(form.get("service"), 120),
    budget: str(form.get("budget"), 80),
    message: str(form.get("message"), 2000),
    source: LEAD_SOURCES.some((s) => s.key === source)
      ? (source as LeadSource)
      : "manual",
    stage: faseValida(funil, stage) ? stage : funil.fases[0].id,
    value: money(form.get("value")),
    notes: null,
    lost_reason: null,
  });
  await log(lead.id, "system", "Lead cadastrado manualmente");
  emitir("lead.novo", leadApi(lead));
  return done();
}

export async function updateLead(id: string, form: FormData): Promise<ActionResult> {
  await assertSession();
  const name = str(form.get("name"), 120);
  if (!name) return { ok: false, error: "Nome é obrigatório" };
  await repo().updateLead(id, {
    name,
    email: str(form.get("email"), 200),
    whatsapp: str(form.get("whatsapp"), 40),
    company: str(form.get("company"), 120),
    service: str(form.get("service"), 120),
    budget: str(form.get("budget"), 80),
    value: money(form.get("value")),
    notes: str(form.get("notes"), 4000),
  });
  return done();
}

export async function moveLead(
  id: string,
  stage: LeadStage,
  lostReason?: string
): Promise<ActionResult> {
  await assertSession();
  const r = repo();
  if (!faseValida(lerFunil(await r.getSettings()), stage)) return { ok: false, error: "Essa fase não existe mais. Recarregue a página." };
  const lead = await r.getLead(id);
  if (!lead) return { ok: false, error: "Lead não encontrado" };
  if (lead.stage === stage) return { ok: true };
  const reason = stage === "perdido" ? (lostReason?.trim().slice(0, 300) || null) : null;
  await changeStage(lead, stage, { lost_reason: reason }, reason ?? undefined);
  return done();
}

/** Probabilidade, fechamento previsto e próximo passo do lead. */
export async function savePipeline(
  id: string,
  body: {
    probabilidade: string;
    fechamento_previsto: string;
    proximo_passo: string;
    proximo_passo_em: string;
  }
): Promise<ActionResult> {
  await assertSession();
  const prob = body.probabilidade.trim();
  const parsed = sanitizarPipeline({
    probabilidade: prob === "" ? null : Number(prob),
    fechamento_previsto: body.fechamento_previsto,
    proximo_passo: body.proximo_passo,
    proximo_passo_em: body.proximo_passo_em,
  });
  if ("error" in parsed) return { ok: false, error: parsed.error };
  const lead = await repo().updateLead(id, parsed.patch);
  if (!lead) return { ok: false, error: "Lead não encontrado" };
  return done();
}

/** Cliente cadastrado à mão: já entra como negócio fechado, sem contar como venda do funil. */
export async function criarCliente(form: FormData): Promise<ActionResult & { id?: string }> {
  await assertSession();
  const name = str(form.get("name"), 120);
  if (!name) return { ok: false, error: "Nome é obrigatório" };
  const lead = await repo().createLead({ name, email: str(form.get("email"), 200), whatsapp: str(form.get("whatsapp"), 40), company: str(form.get("company"), 120), service: str(form.get("service"), 120), budget: null, message: null, source: "manual", stage: "ganho", value: money(form.get("value")), notes: str(form.get("notes"), 4000), lost_reason: null });
  await log(lead.id, "system", "Cliente cadastrado à mão");
  emitir("lead.novo", leadApi(lead));
  return { ...done(), id: lead.id };
}

/** Edição direto na ficha: só os campos conhecidos, um ou mais por vez. */
export async function editarLead(id: string, raw: Record<string, unknown>): Promise<ActionResult> {
  await assertSession();
  const patch: Partial<Lead> = {};
  const limites = { name: 120, email: 200, whatsapp: 40, company: 120, service: 120, budget: 80, notes: 4000 } as const;
  for (const [k, max] of Object.entries(limites) as [keyof typeof limites, number][]) {
    if (!(k in raw)) continue;
    const v = typeof raw[k] === "string" ? raw[k].trim().slice(0, max) : "";
    if (k === "name") {
      if (!v) return { ok: false, error: "Nome é obrigatório" };
      patch.name = v;
    } else patch[k] = v || null;
  }
  if ("value" in raw) {
    const v = raw.value;
    if (v !== null && !(typeof v === "number" && Number.isFinite(v) && v >= 0)) return { ok: false, error: "Confira o valor" };
    patch.value = v === null ? null : Math.round(v);
  }
  if ("source" in raw) {
    const s = LEAD_SOURCES.find((x) => x.key === raw.source);
    if (!s) return { ok: false, error: "Origem inválida" };
    patch.source = s.key;
  }
  if ("pos_venda" in raw) {
    const f = lerFunil(await repo().getSettings());
    if (!f.posVenda.some((x) => x.id === raw.pos_venda)) return { ok: false, error: "Essa fase não existe mais" };
    patch.pos_venda = raw.pos_venda as string;
  }
  const pipe = sanitizarPipeline(raw);
  if ("error" in pipe) return { ok: false, error: pipe.error };
  const lead = await repo().updateLead(id, { ...patch, ...pipe.patch });
  return lead ? done() : { ok: false, error: "Lead não encontrado" };
}

export async function deleteLead(id: string): Promise<ActionResult> {
  await assertSession();
  await repo().deleteLead(id);
  return done();
}

export async function addNote(leadId: string, text: string): Promise<ActionResult> {
  await assertSession();
  const clean = text.trim().slice(0, 1000);
  if (!clean) return { ok: false, error: "Escreva algo" };
  await log(leadId, "note", clean);
  // Contato registrado conta como movimento (zera o "parado há X dias").
  await repo().updateLead(leadId, {});
  return done();
}

/* ── Propostas ── */

export async function createProposal(form: FormData): Promise<void> {
  await assertSession();
  const r = repo();
  const leadId = str(form.get("lead_id"), 64);
  const lead = leadId ? await r.getLead(leadId) : null;
  const tpl = PROPOSAL_TEMPLATES.find((t) => t.key === form.get("template"));
  const validUntil = new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
  const proposal = await r.createProposal({
    lead_id: lead?.id ?? null,
    title:
      str(form.get("title"), 200) ??
      `${tpl?.label ?? "Proposta"}${lead ? ` — ${lead.company ?? lead.name}` : ""}`,
    status: "draft",
    style: tpl?.style ?? "criativa",
    intro: tpl?.intro ?? null,
    results: tpl?.results ?? [],
    scope: tpl?.scope ?? [],
    valid_until: validUntil,
    notes: tpl?.notes ?? null,
    removed: [],
    sent_at: null,
    accepted_at: null,
    signer_name: null,
    signer_email: null,
  });
  await log(lead?.id ?? null, "proposal", `Rascunho criado: ${proposal.title}`);
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/proposals/${proposal.id}`);
}

export interface ProposalDraft {
  title: string;
  lead_id: string | null;
  style: "criativa" | "formal";
  intro: string;
  results: unknown;
  scope: unknown;
  valid_until: string | null;
  notes: string;
}

export async function saveProposal(id: string, draft: ProposalDraft): Promise<ActionResult> {
  await assertSession();
  const r = repo();
  const current = await r.getProposal(id);
  if (!current) return { ok: false, error: "Proposta não encontrada" };
  if (current.status === "accepted")
    return { ok: false, error: "Proposta aceita não pode ser editada" };
  const title = draft.title.trim().slice(0, 200);
  if (!title) return { ok: false, error: "Dê um título à proposta" };
  await r.updateProposal(id, {
    title,
    lead_id: draft.lead_id || null,
    style: draft.style === "formal" ? "formal" : "criativa",
    intro: draft.intro.trim().slice(0, 2000) || null,
    results: parseResults(draft.results),
    scope: parseScope(draft.scope),
    valid_until:
      draft.valid_until && /^\d{4}-\d{2}-\d{2}$/.test(draft.valid_until)
        ? draft.valid_until
        : null,
    notes: draft.notes.trim().slice(0, 2000) || null,
  });
  return done();
}

export async function sendProposal(id: string): Promise<ActionResult> {
  await assertSession();
  const r = repo();
  const p = await r.getProposal(id);
  if (!p) return { ok: false, error: "Proposta não encontrada" };
  if (p.scope.length === 0) return { ok: false, error: "Adicione ao menos um item ao escopo" };
  const [settings, lead, base] = await Promise.all([
    r.getSettings(),
    p.lead_id ? r.getLead(p.lead_id) : null,
    siteUrl(),
  ]);
  const url = `${base}/p/${p.token}`;
  if (p.status === "draft") {
    await r.updateProposal(id, { status: "sent", sent_at: new Date().toISOString() });
    if (lead) {
      const destino = destinoDoGatilho(lerFunil(settings), lead.stage, "proposta_enviada");
      if (destino) await changeStage(lead, destino, { value: proposalTotal(p) });
      await log(lead.id, "proposal", `Proposta enviada: ${p.title}`);
    }
  }
  let emailed = false;
  if (lead?.email && mailConfigured()) {
    emailed = await sendEmail(settings, {
      to: lead.email,
      subject: `${settings.studio_name} — ${p.title}`,
      html: emailLayout(settings, {
        eyebrow: "Proposta",
        heading: p.title,
        body: [
          `Olá, ${lead.name.split(" ")[0]}! Preparamos a proposta com o escopo aberto item a item.`,
          `Investimento: ${brl.format(proposalTotal(p))}.`,
          "Você pode aceitar direto pela página — inclusive sem os itens marcados como removíveis.",
        ],
        cta: { label: "Ver proposta", url },
      }),
    });
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, emailed, url };
}

export async function deleteProposal(id: string): Promise<ActionResult> {
  await assertSession();
  await repo().deleteProposal(id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/proposals");
}

/* ── Contratos ── */

async function newContract(opts: {
  leadId: string | null;
  proposalId: string | null;
  title: string;
  templateKey: string;
  value: number | null;
  scopeLines?: string[];
}) {
  const r = repo();
  const [settings, lead] = await Promise.all([
    r.getSettings(),
    opts.leadId ? r.getLead(opts.leadId) : null,
  ]);
  const tpl = contractTemplate(opts.templateKey);
  const clauses = fillClauses(tpl.clauses, {
    contratante: lead?.company ?? lead?.name ?? "CONTRATANTE",
    contratada: settings.legal_name || settings.studio_name,
    valor: opts.value != null ? brl.format(opts.value) : "[valor]",
  });
  if (opts.scopeLines?.length) {
    clauses.splice(1, 0, {
      title: "Escopo contratado",
      body: opts.scopeLines.map((l) => `• ${l}`).join("\n"),
    });
  }
  const contract = await r.createContract({
    lead_id: lead?.id ?? null,
    proposal_id: opts.proposalId,
    title: opts.title,
    template: tpl.key,
    clauses,
    value: opts.value,
    status: "draft",
    sent_at: null,
    signed_at: null,
    signer_name: null,
    signer_doc_type: null,
    signer_doc: null,
    signer_address: null,
  });
  await log(lead?.id ?? null, "contract", `Contrato gerado: ${contract.title}`);
  return contract;
}

export async function createContract(form: FormData): Promise<void> {
  await assertSession();
  const leadId = str(form.get("lead_id"), 64);
  const lead = leadId ? await repo().getLead(leadId) : null;
  const contract = await newContract({
    leadId: lead?.id ?? null,
    proposalId: null,
    title:
      str(form.get("title"), 200) ??
      `Contrato — ${lead?.company ?? lead?.name ?? "novo cliente"}`,
    templateKey: String(form.get("template") ?? "servico"),
    value: money(form.get("value")) ?? lead?.value ?? null,
  });
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/contracts/${contract.id}`);
}

/** Aceite → contrato pré-preenchido em 1 clique (escopo aceito + valor). */
export async function contractFromProposal(proposalId: string, templateKey = "servico"): Promise<void> {
  await assertSession();
  const r = repo();
  const p = await r.getProposal(proposalId);
  if (!p) throw new Error("Proposta não encontrada");
  const existing = (await r.listContracts()).find((c) => c.proposal_id === p.id);
  if (existing) redirect(`/dashboard/contracts/${existing.id}`);
  const removed = new Set(p.removed);
  const contract = await newContract({
    leadId: p.lead_id,
    proposalId: p.id,
    title: `Contrato — ${p.title}`,
    templateKey,
    value: proposalAcceptedTotal(p),
    scopeLines: p.scope
      .filter((_, i) => !removed.has(i))
      .map((s) => `${s.name}${s.description ? ` — ${s.description}` : ""}`),
  });
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/contracts/${contract.id}`);
}

export async function saveContract(
  id: string,
  draft: { title: string; value: string; clauses: unknown; lead_id: string | null }
): Promise<ActionResult> {
  await assertSession();
  const r = repo();
  const current = await r.getContract(id);
  if (!current) return { ok: false, error: "Contrato não encontrado" };
  if (current.status === "signed")
    return { ok: false, error: "Contrato assinado não pode ser editado" };
  const title = draft.title.trim().slice(0, 200);
  if (!title) return { ok: false, error: "Dê um título ao contrato" };
  await r.updateContract(id, {
    title,
    value: money(draft.value),
    clauses: parseClauses(draft.clauses),
    lead_id: draft.lead_id || null,
  });
  return done();
}

export async function sendContract(id: string): Promise<ActionResult> {
  await assertSession();
  const r = repo();
  const c = await r.getContract(id);
  if (!c) return { ok: false, error: "Contrato não encontrado" };
  if (c.clauses.length === 0) return { ok: false, error: "O contrato está sem cláusulas" };
  const [settings, lead, base] = await Promise.all([
    r.getSettings(),
    c.lead_id ? r.getLead(c.lead_id) : null,
    siteUrl(),
  ]);
  const url = `${base}/c/${c.token}`;
  if (c.status === "draft") {
    await r.updateContract(id, { status: "sent", sent_at: new Date().toISOString() });
    await log(lead?.id ?? null, "contract", `Contrato enviado para assinatura`);
  }
  let emailed = false;
  if (lead?.email && mailConfigured()) {
    emailed = await sendEmail(settings, {
      to: lead.email,
      subject: `${settings.studio_name} — contrato para assinatura`,
      html: emailLayout(settings, {
        eyebrow: "Contrato",
        heading: c.title,
        body: [
          `Olá, ${lead.name.split(" ")[0]}! O contrato está pronto para assinatura digital.`,
          "Leva menos de um minuto: confira as cláusulas, informe seus dados e assine.",
        ],
        cta: { label: "Revisar e assinar", url },
      }),
    });
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, emailed, url };
}

export async function cancelContract(id: string): Promise<ActionResult> {
  await assertSession();
  const r = repo();
  const c = await r.updateContract(id, { status: "cancelled" });
  await log(c?.lead_id ?? null, "contract", "Contrato cancelado");
  return done();
}

export async function deleteContract(id: string): Promise<ActionResult> {
  await assertSession();
  await repo().deleteContract(id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/contracts");
}

/** Pedido de revisão do cliente: resolver (avisa o cliente) ou reabrir. */
export async function resolveRevision(id: string, resolved: boolean): Promise<ActionResult> {
  await assertSession();
  const r = repo();
  const rev = await r.updateRevision(id, {
    status: resolved ? "resolvida" : "aberta",
    resolved_at: resolved ? new Date().toISOString() : null,
  });
  if (!rev) return { ok: false, error: "Pedido não encontrado" };
  const c = await r.getContract(rev.contract_id);
  if (!c) return done();
  await log(
    c.lead_id,
    "contract",
    `${resolved ? "Revisão resolvida" : "Revisão reaberta"}: cláusula ${rev.clause_index + 1}ª (${rev.clause_title || "sem título"})`
  );
  let emailed = false;
  const lead = c.lead_id ? await r.getLead(c.lead_id) : null;
  if (resolved && lead?.email && mailConfigured() && c.status === "sent") {
    const [settings, base] = await Promise.all([r.getSettings(), siteUrl()]);
    emailed = await sendEmail(settings, {
      to: lead.email,
      subject: `${settings.studio_name} — revisamos o contrato`,
      html: emailLayout(settings, {
        eyebrow: "Contrato",
        heading: "Seu pedido de revisão foi atendido",
        body: [
          `Olá, ${lead.name.split(" ")[0]}! Revisamos a cláusula ${rev.clause_index + 1}ª (${rev.clause_title || "sem título"}) como você pediu.`,
          "Confira a versão atual e, se estiver tudo certo, assine pelo mesmo link.",
        ],
        cta: { label: "Rever e assinar", url: `${base}/c/${c.token}` },
      }),
    });
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, emailed };
}

/* ── Recebimentos ── */

export async function generateReceivables(
  contractId: string,
  planKey: string,
  firstDue: string
): Promise<ActionResult> {
  await assertSession();
  const r = repo();
  const c = await r.getContract(contractId);
  if (!c || c.value == null) return { ok: false, error: "Contrato sem valor" };
  // "clausula": parcelas lidas da cláusula de pagamento (lib/parcelas.ts).
  const sugestao = planKey === "clausula" ? sugerirParcelas(c.clauses) : null;
  const preset = INSTALLMENT_PLANS.find((p) => p.key === planKey);
  const plan = sugestao
    ? {
        label: "pela cláusula de pagamento",
        split: sugestao.parcelas.map((p) => p.percentual / 100),
        offsets: sugestao.parcelas.map((p) => p.dias),
      }
    : preset
      ? { label: preset.label, split: preset.split, offsets: preset.split.map((_, i) => i * preset.every) }
      : null;
  if (!plan) return { ok: false, error: "Plano inválido" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(firstDue)) return { ok: false, error: "Data inválida" };
  const existing = (await r.listReceivables()).filter((x) => x.contract_id === c.id);
  if (existing.length > 0) return { ok: false, error: "Este contrato já tem parcelas" };

  const start = new Date(`${firstDue}T12:00:00Z`).getTime();
  const n = plan.split.length;
  let allocated = 0;
  const rows = plan.split.map((share, i) => {
    // Última parcela absorve o arredondamento — soma sempre bate com o contrato.
    const amount = i === n - 1 ? c.value! - allocated : Math.round(c.value! * share);
    allocated += amount;
    return {
      lead_id: c.lead_id,
      contract_id: c.id,
      description: `${n > 1 ? `Parcela ${i + 1}/${n}` : "Pagamento único"} — ${c.title.replace(/^Contrato — /, "")}`,
      amount,
      due_date: new Date(start + plan.offsets[i] * 864e5).toISOString().slice(0, 10),
      status: "pendente" as const,
      paid_at: null,
      payment_url: null,
    };
  });
  await r.createReceivables(rows);
  await log(c.lead_id, "payment", `${n} ${n === 1 ? "cobrança gerada" : "parcelas geradas"} (${plan.label})`);
  return done();
}

export async function addReceivable(form: FormData): Promise<ActionResult> {
  await assertSession();
  const description = str(form.get("description"), 200);
  const amount = money(form.get("amount"));
  const due = str(form.get("due_date"), 10);
  if (!description || amount == null || !due) return { ok: false, error: "Preencha descrição, valor e vencimento" };
  const leadId = str(form.get("lead_id"), 64);
  await repo().createReceivables([
    {
      lead_id: leadId,
      contract_id: null,
      description,
      amount,
      due_date: due,
      status: "pendente",
      paid_at: null,
      payment_url: str(form.get("payment_url"), 1000),
    },
  ]);
  return done();
}

export async function setReceivablePaid(id: string, paid: boolean): Promise<ActionResult> {
  await assertSession();
  const r = repo();
  const rec = await r.updateReceivable(id, {
    status: paid ? "pago" : "pendente",
    paid_at: paid ? new Date().toISOString() : null,
  });
  if (rec && paid) {
    await log(rec.lead_id, "payment", `Recebido: ${rec.description} — ${brl.format(rec.amount)}`);
    emitir("parcela.paga", recebimentoApi(rec));
  }
  return done();
}

export async function updateReceivable(
  id: string,
  patch: { due_date?: string; payment_url?: string | null }
): Promise<ActionResult> {
  await assertSession();
  const clean: { due_date?: string; payment_url?: string | null } = {};
  if (patch.due_date && /^\d{4}-\d{2}-\d{2}$/.test(patch.due_date)) clean.due_date = patch.due_date;
  if (patch.payment_url !== undefined) clean.payment_url = patch.payment_url?.trim().slice(0, 1000) || null;
  await repo().updateReceivable(id, clean);
  return done();
}

export async function deleteReceivable(id: string): Promise<ActionResult> {
  await assertSession();
  await repo().deleteReceivable(id);
  return done();
}

/* ── Configurações ── */

export async function saveSettings(form: FormData): Promise<ActionResult> {
  await assertSession();
  const text = (k: string, max = 300) => (str(form.get(k), max) ?? "");
  const accent = form.get("accent");
  const services = (str(form.get("services"), 2000) ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  const patch: Partial<StudioSettings> = {
    studio_name: text("studio_name", 80) || "Seu Estúdio",
    legal_name: text("legal_name", 160),
    tax_id: text("tax_id", 40),
    address: text("address", 300),
    email: text("email", 200),
    whatsapp: text("whatsapp", 40),
    signer_name: text("signer_name", 120),
    signer_role: text("signer_role", 80),
    logo_url: str(form.get("logo_url"), 1000),
    accent: isHexColor(accent) ? accent : "#8E90A1",
    services,
    onboarded: true,
    reminders: form.get("reminders") === "on",
  };
  await repo().updateSettings(patch);
  return done();
}
