import "server-only";
import crypto from "crypto";
import { contractContentHash } from "@/lib/contract-hash";
import { diaLocal } from "@/lib/dias";
import {
  DEFAULT_SETTINGS,
  type Activity,
  type Contract,
  type ContractRevision,
  type Lead,
  type Proposal,
  type Receivable,
  type StudioSettings,
} from "@/lib/types";
import { ABERTURA_PADRAO, exemplos, type Prospect } from "@/lib/prospeccao";
import type { Repo } from "./repo";

/**
 * Modo demo — nenhuma env configurada. Estado em memória do processo
 * (`globalThis`), semeado com um estúdio fictício e datas relativas a
 * "agora", para a apresentação sempre parecer viva. Reinicia a cada
 * restart/cold start: é vitrine, não armazenamento.
 */

interface DemoState {
  settings: StudioSettings;
  leads: Lead[];
  prospects: Prospect[];
  activities: Activity[];
  proposals: Proposal[];
  contracts: Contract[];
  revisions: ContractRevision[];
  receivables: Receivable[];
}

const DAY = 864e5;

/** Tokens fixos: links públicos do demo estáveis entre restarts. */
export const DEMO_TOKENS = {
  proposalSent: "7f3c9a1e5b2d4c6f8a0e1b3d5f7a9c2e",
  proposalAccepted: "2b4d6f8a0c1e3a5c7e9b1d3f5a7c9e0b",
  contractSent: "9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b",
  contractSigned: "4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f",
};

function seed(): DemoState {
  const now = Date.now();
  const ago = (d: number, h = 0) => new Date(now - d * DAY - h * 36e5).toISOString();
  const ahead = (d: number) => new Date(now + d * DAY).toISOString().slice(0, 10);
  /** Dia de negócio no fuso local (prazos e fechamento previsto). */
  const dia = (d: number) => diaLocal(now + d * DAY);

  const lead = (
    id: string,
    p: Partial<Lead> & Pick<Lead, "name" | "stage">,
    createdDaysAgo: number,
    touchedDaysAgo = createdDaysAgo
  ): Lead => ({
    id,
    created_at: ago(createdDaysAgo),
    updated_at: ago(touchedDaysAgo),
    email: `${p.name.split(" ")[0].toLowerCase()}@exemplo.com`,
    whatsapp: null,
    company: null,
    service: null,
    budget: null,
    message: null,
    source: "formulario",
    value: null,
    notes: null,
    lost_reason: null,
    ...p,
  });

  const leads: Lead[] = [
    lead("l-01", { name: "Marina Couto", company: "Café Aurora", service: "Identidade visual", budget: "R$ 8–12 mil", stage: "novo", message: "Vamos abrir a segunda unidade e queremos repensar a marca antes disso.", whatsapp: "+55 11 98888-1201" }, 0),
    lead("l-02", { name: "Rafael Nunes", company: "Nunes Arquitetura", service: "Site", budget: "R$ 15–20 mil", stage: "novo", source: "indicacao", message: "Indicação da Júlia (Estúdio Mato). Precisamos de um site portfólio." }, 2),
    lead("l-03", { name: "Beatriz Lima", company: "Editora Pássaro", service: "Ilustração", budget: "R$ 5–8 mil", stage: "contato", value: 6500, message: "Capa + 12 ilustrações internas para um livro infantil.", fechamento_previsto: dia(40) }, 9, 7),
    lead("l-04", { name: "Tomás Ferreira", company: "Ferreira Games", service: "Direção de arte", stage: "contato", source: "instagram", message: "Key art para o lançamento na Steam.", value: 7000, fechamento_previsto: dia(-3) }, 12, 6),
    lead("l-05", { name: "Helena Prado", company: "Prado Cosméticos", service: "Identidade visual", budget: "R$ 20 mil+", stage: "proposta", value: 18400, fechamento_previsto: dia(10), proximo_passo: "Ligar para tirar as dúvidas da proposta", proximo_passo_em: dia(-1) }, 16, 3),
    lead("l-06", { name: "Caio Mendes", company: "Mendes & Filhos", service: "Site", stage: "proposta", value: 9800, source: "indicacao", probabilidade: 30, fechamento_previsto: dia(25), proximo_passo: "Mandar o case de um site parecido", proximo_passo_em: dia(2) }, 20, 8),
    lead("l-07", { name: "Luiza Andrade", company: "Festival Frequência", service: "Direção de arte", stage: "negociacao", value: 24000, fechamento_previsto: dia(5), proximo_passo: "Responder o pedido de revisão da cláusula 3ª", proximo_passo_em: dia(0) }, 25, 2),
    lead("l-08", { name: "Pedro Sato", company: "Sato Café Especial", service: "Identidade visual", stage: "ganho", value: 14200, source: "indicacao" }, 48, 10),
    lead("l-09", { name: "Ana Ribeiro", company: "Ribeiro Advocacia", service: "Site", stage: "ganho", value: 11000 }, 70, 30),
    lead("l-10", { name: "Gustavo Reis", company: "Bloco Studio", service: "Ilustração", stage: "perdido", value: 4000, lost_reason: "Orçamento abaixo do escopo" }, 40, 21),
    lead("l-11", { name: "Clara Moura", company: "Moura Moda", service: "Identidade visual", stage: "contato", source: "instagram" }, 5, 1),
  ];

  const act = (
    id: string,
    lead_id: string,
    kind: Activity["kind"],
    text: string,
    daysAgo: number,
    author: string | null = "Você",
    extra: Partial<Activity> = {}
  ): Activity => ({ id, lead_id, kind, text, created_at: ago(daysAgo, 2), author, ...extra });

  const activities: Activity[] = [
    act("a-01", "l-01", "system", "Lead entrou pelo formulário do site", 0, null),
    act("a-02", "l-02", "system", "Lead cadastrado (indicação)", 2),
    act("a-03", "l-03", "note", "Call de 30 min — quer prazo até o fim do mês", 7),
    act("a-04", "l-04", "note", "Mandei portfólio de key arts por e-mail", 6),
    act("a-05", "l-05", "proposal", "Proposta enviada: Identidade Prado Cosméticos", 3),
    act("a-06", "l-05", "proposal", "Cliente abriu a proposta (3ª visualização)", 1, null),
    act("a-07", "l-06", "proposal", "Proposta enviada: Site Mendes & Filhos", 8),
    act("a-08", "l-07", "stage", "Movido para Negociação", 2, "Você", { from_stage: "proposta", to_stage: "negociacao" }),
    act("a-09", "l-07", "note", "Pediu para parcelar em 3x — ok", 2),
    act("a-10", "l-08", "proposal", "Proposta aceita (sem o item de papelaria)", 14, null),
    act("a-11", "l-08", "contract", "Contrato assinado por Pedro Sato", 10, null),
    act("a-12", "l-09", "contract", "Contrato assinado por Ana Ribeiro", 32, null),
    act("a-13", "l-09", "payment", "Parcela 1/2 recebida — R$ 5.500", 30),
    act("a-14", "l-10", "stage", "Movido para Perdido: orçamento abaixo do escopo", 21, "Você", { from_stage: "proposta", to_stage: "perdido" }),
    act("a-16", "l-08", "stage", "Movido para Ganho (contrato assinado)", 10, null, { from_stage: "negociacao", to_stage: "ganho" }),
    act("a-17", "l-09", "stage", "Movido para Ganho (contrato assinado)", 32, null, { from_stage: "proposta", to_stage: "ganho" }),
    act("a-15", "l-11", "note", "Respondeu no Instagram, pediu tabela de valores", 1),
  ];

  const proposals: Proposal[] = [
    {
      id: "p-01",
      created_at: ago(4),
      updated_at: ago(3),
      token: DEMO_TOKENS.proposalSent,
      lead_id: "l-05",
      title: "Identidade visual — Prado Cosméticos",
      status: "sent",
      style: "criativa",
      intro:
        "A Prado já tem produto de prateleira premium, mas a marca ainda conversa como farmácia de bairro. A proposta é alinhar o que vocês entregam com o que o cliente percebe antes de abrir o frasco.",
      results: [
        { value: "6 sem.", label: "Do kickoff à marca aplicada", detail: "Com duas rodadas de revisão por etapa." },
        { value: "1 sistema", label: "Marca, embalagem e social no mesmo idioma", detail: "Guia de uso entregue em PDF e Figma." },
      ],
      scope: [
        { name: "Imersão e estratégia de marca", description: "Workshop de 3h, pesquisa de referências e plataforma de marca.", price: 4200, flex: "fixo" },
        { name: "Identidade visual", description: "Logotipo, paleta, tipografia e elementos gráficos.", price: 7800, flex: "fixo" },
        { name: "Aplicação em embalagens", description: "3 SKUs com arte-final.", price: 4400, flex: "negociavel" },
        { name: "Kit de social media", description: "12 templates editáveis no Figma.", price: 2000, flex: "removivel" },
      ],
      valid_until: ahead(12),
      notes: "Condição: 40% no aceite, 30% na aprovação da identidade e 30% na entrega final.",
      removed: [],
      sent_at: ago(3),
      accepted_at: null,
      signer_name: null,
      signer_email: null,
      view_count: 3,
      viewed_at: ago(1),
    },
    {
      id: "p-02",
      created_at: ago(9),
      updated_at: ago(8),
      token: "5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d",
      lead_id: "l-06",
      title: "Site institucional — Mendes & Filhos",
      status: "sent",
      style: "formal",
      intro: "Site de 5 páginas com CMS para a equipe publicar obras concluídas.",
      results: [],
      scope: [
        { name: "Arquitetura de informação e wireframes", price: 2400, flex: "fixo" },
        { name: "Design de interface (5 páginas)", price: 4600, flex: "fixo" },
        { name: "Desenvolvimento com CMS", price: 2800, flex: "negociavel" },
      ],
      valid_until: ahead(6),
      notes: null,
      removed: [],
      sent_at: ago(8),
      accepted_at: null,
      signer_name: null,
      signer_email: null,
      view_count: 0,
      viewed_at: null,
    },
    {
      id: "p-03",
      created_at: ago(18),
      updated_at: ago(14),
      token: DEMO_TOKENS.proposalAccepted,
      lead_id: "l-08",
      title: "Identidade visual — Sato Café Especial",
      status: "accepted",
      style: "criativa",
      intro: "Uma marca que carregue o cuidado de torra que o Sato já tem no balcão.",
      results: [{ value: "5 sem.", label: "Prazo total" }],
      scope: [
        { name: "Estratégia de marca", price: 3200, flex: "fixo" },
        { name: "Identidade visual", price: 7400, flex: "fixo" },
        { name: "Rótulos de café (4 origens)", price: 3600, flex: "negociavel" },
        { name: "Papelaria", price: 1800, flex: "removivel" },
      ],
      valid_until: ago(4).slice(0, 10),
      notes: null,
      removed: [3],
      sent_at: ago(17),
      accepted_at: ago(14),
      signer_name: "Pedro Sato",
      signer_email: "pedro@exemplo.com",
      view_count: 5,
      viewed_at: ago(14),
    },
    {
      id: "p-04",
      created_at: ago(1),
      updated_at: ago(1),
      token: "0d9c8b7a6f5e4d3c2b1a0f9e8d7c6b5a",
      lead_id: "l-07",
      title: "Direção de arte — Festival Frequência 2027",
      status: "draft",
      style: "criativa",
      intro: null,
      results: [],
      scope: [
        { name: "Conceito visual do festival", price: 9000, flex: "fixo" },
        { name: "Key visual + desdobramentos", price: 11000, flex: "fixo" },
        { name: "Sinalização do evento", price: 4000, flex: "removivel" },
      ],
      valid_until: ahead(15),
      notes: null,
      removed: [],
      sent_at: null,
      accepted_at: null,
      signer_name: null,
      signer_email: null,
      view_count: 0,
      viewed_at: null,
    },
  ];

  const studio: StudioSettings = {
    ...DEFAULT_SETTINGS,
    studio_name: "Estúdio Lumen",
    legal_name: "Lumen Design Ltda.",
    tax_id: "00.000.000/0001-00",
    address: "Rua Augusta, 1200 — São Paulo, SP",
    email: "ola@estudiolumen.com",
    whatsapp: "+55 11 90000-0000",
    signer_name: "Joana Lumen",
    signer_role: "Diretora criativa",
    accent: "#8E90A1",
    onboarded: true,
  };
  const signed = <C extends Contract>(c: C): C => ({ ...c, content_hash: contractContentHash(c, studio) });

  const baseClauses = [
    { title: "Objeto", body: "Prestação de serviços de design pela CONTRATADA à CONTRATANTE, conforme escopo da proposta aceita, que integra este contrato." },
    { title: "Valor e pagamento", body: "O valor total é de {{VALOR}}, pago em 40% na assinatura, 30% na aprovação da etapa principal e 30% na entrega final." },
    { title: "Prazos e aprovações", body: "Cada rodada de aprovação prevê retorno da CONTRATANTE em até 3 (três) dias úteis; atrasos de retorno deslocam o cronograma na mesma proporção." },
    { title: "Propriedade intelectual", body: "Após a quitação integral, os direitos patrimoniais sobre as entregas finais aprovadas são cedidos à CONTRATANTE." },
  ];

  const contracts: Contract[] = [
    signed({
      id: "c-01",
      created_at: ago(14),
      updated_at: ago(10),
      token: DEMO_TOKENS.contractSigned,
      lead_id: "l-08",
      proposal_id: "p-03",
      title: "Contrato — Identidade visual Sato Café Especial",
      template: "servico",
      clauses: baseClauses.map((c) => ({ ...c, body: c.body.replace("{{VALOR}}", "R$ 14.200") })),
      value: 14200,
      status: "signed",
      sent_at: ago(13),
      signed_at: ago(10),
      signer_name: "Pedro Sato",
      signer_doc_type: "CNPJ",
      signer_doc: "12.345.678/0001-90",
      signer_address: "Rua dos Pinheiros, 1000 — São Paulo, SP",
      view_count: 2,
    }),
    signed({
      id: "c-02",
      created_at: ago(34),
      updated_at: ago(32),
      token: "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d",
      lead_id: "l-09",
      proposal_id: null,
      title: "Contrato — Site Ribeiro Advocacia",
      template: "servico",
      clauses: baseClauses.map((c) => ({ ...c, body: c.body.replace("{{VALOR}}", "R$ 11.000") })),
      value: 11000,
      status: "signed",
      sent_at: ago(33),
      signed_at: ago(32),
      signer_name: "Ana Ribeiro",
      signer_doc_type: "CPF",
      signer_doc: "123.456.789-00",
      signer_address: "Av. Paulista, 500 — São Paulo, SP",
      view_count: 1,
    }),
    {
      id: "c-03",
      created_at: ago(2),
      updated_at: ago(2),
      token: DEMO_TOKENS.contractSent,
      lead_id: "l-07",
      proposal_id: null,
      title: "Contrato — Direção de arte Festival Frequência",
      template: "servico",
      clauses: baseClauses.map((c) => ({ ...c, body: c.body.replace("{{VALOR}}", "R$ 24.000") })),
      value: 24000,
      status: "sent",
      sent_at: ago(2),
      signed_at: null,
      signer_name: null,
      signer_doc_type: null,
      signer_doc: null,
      signer_address: null,
      view_count: 0,
    },
  ];

  const revisions: ContractRevision[] = [
    {
      id: "rv-01",
      created_at: ago(1),
      contract_id: "c-03",
      clause_index: 2,
      clause_title: "Prazos e aprovações",
      request: "Podemos ter 5 dias úteis para o retorno? A diretoria aprova em comitê.",
      requester: "Luiza Andrade",
      status: "aberta",
      resolved_at: null,
    },
  ];

  const rec = (
    id: string,
    p: Pick<Receivable, "lead_id" | "contract_id" | "description" | "amount" | "due_date" | "status"> &
      Partial<Receivable>
  ): Receivable => ({
    id,
    created_at: ago(10),
    paid_at: null,
    payment_url: null,
    reminded_at: null,
    ...p,
  });

  const receivables: Receivable[] = [
    rec("r-01", { lead_id: "l-09", contract_id: "c-02", description: "Parcela 1/2 — Site Ribeiro Advocacia", amount: 5500, due_date: ago(31).slice(0, 10), status: "pago", paid_at: ago(30) }),
    rec("r-02", { lead_id: "l-09", contract_id: "c-02", description: "Parcela 2/2 — Site Ribeiro Advocacia", amount: 5500, due_date: ago(2).slice(0, 10), status: "pendente", payment_url: "00020126580014BR.GOV.BCB.PIX0136demo-pix-copia-e-cola", reminded_at: ago(2) }),
    rec("r-03", { lead_id: "l-08", contract_id: "c-01", description: "Parcela 1/3 — Identidade Sato", amount: 5680, due_date: ago(9).slice(0, 10), status: "pago", paid_at: ago(9) }),
    rec("r-04", { lead_id: "l-08", contract_id: "c-01", description: "Parcela 2/3 — Identidade Sato", amount: 4260, due_date: ahead(18), status: "pendente" }),
    rec("r-05", { lead_id: "l-08", contract_id: "c-01", description: "Parcela 3/3 — Identidade Sato", amount: 4260, due_date: ahead(48), status: "pendente" }),
  ];

  // Fila vazia de propósito: ela enche na primeira pesquisa, para dar para ver acontecer.
  const [a, b] = exemplos(now);
  const prospects: Prospect[] = [
    { ...a, id: "pr-01", created_at: ago(9), empresa: "Padaria Imaginária", contato: "Davi Exemplo", cargo: "Dono", fato: "vai abrir aos domingos", fato_em: ago(10), status: "respondeu", ultimo_toque: ago(1) },
    { ...b, id: "pr-02", created_at: ago(8), empresa: "Ateliê Hipotético", contato: "Nina Teste", cargo: "Fundadora", fato: "contratou a primeira gerente", fato_em: ago(9), status: "abordada", ultimo_toque: ago(4) },
  ];

  return {
    settings: {
      ...studio,
      prospeccao: {
        ia: null,
        canal: null,
        pesquisa_em: null,
        perfil: { vende: "Identidade e site para marcas pequenas que estão crescendo.", bom: "Um café de bairro que ia abrir a segunda unidade.", ruim: "Uma rede grande, com decisão lenta.", sinal: "Anuncia unidade nova ou contrata a primeira pessoa de marketing.", onde: "Jornal da cidade, redes da empresa e páginas de vagas.", abertura: ABERTURA_PADRAO },
      },
    },
    leads,
    prospects,
    activities,
    proposals,
    contracts,
    revisions,
    receivables,
  };
}

const g = globalThis as unknown as { __cmDemo?: DemoState; __cmDemoEm?: number };

/** Demo público: tudo volta ao ponto de partida depois deste tempo
 * (DEMO_RESET_MIN, padrão 30; 0 desliga). */
function resetMs(): number {
  const n = Number(process.env.DEMO_RESET_MIN ?? 30);
  return Number.isFinite(n) && n > 0 ? n * 60_000 : 0;
}

function state(): DemoState {
  const ms = resetMs();
  if (!g.__cmDemo || (ms && Date.now() - (g.__cmDemoEm ?? 0) > ms)) resetDemo();
  return g.__cmDemo!;
}

const nowIso = () => new Date().toISOString();
const token = () => crypto.randomBytes(16).toString("hex");
const byNewest = <T extends { created_at: string }>(a: T, b: T) =>
  b.created_at.localeCompare(a.created_at);

function patchIn<T extends { id: string }>(
  list: T[],
  id: string,
  patch: Partial<T>,
  touch = true
): T | null {
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) return null;
  list[i] = {
    ...list[i],
    ...patch,
    ...(touch ? { updated_at: nowIso() } : {}),
  };
  return list[i];
}

/** Volta o demo ao ponto de partida. */
export function resetDemo() {
  g.__cmDemo = seed();
  g.__cmDemoEm = Date.now();
}

export const demoRepo: Repo = {
  kind: "demo",

  async getSettings() {
    return state().settings;
  },
  async updateSettings(patch) {
    const s = state();
    s.settings = { ...s.settings, ...patch, id: "studio" };
    return s.settings;
  },

  async listLeads() {
    return [...state().leads].sort(byNewest);
  },
  async getLead(id) {
    return state().leads.find((l) => l.id === id) ?? null;
  },
  async createLead(input) {
    const row: Lead = {
      ...input,
      id: crypto.randomUUID(),
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    state().leads.push(row);
    return row;
  },
  async updateLead(id, patch) {
    return patchIn(state().leads, id, patch);
  },
  async deleteLead(id) {
    const s = state();
    s.leads = s.leads.filter((l) => l.id !== id);
    s.activities = s.activities.filter((a) => a.lead_id !== id);
  },

  async listActivities(leadId) {
    return state()
      .activities.filter((a) => !leadId || a.lead_id === leadId)
      .sort(byNewest);
  },
  async addActivity(input) {
    const row: Activity = { ...input, id: crypto.randomUUID(), created_at: nowIso() };
    state().activities.push(row);
    return row;
  },

  async listProspects() {
    return [...state().prospects].sort(byNewest);
  },
  async getProspect(id) {
    return state().prospects.find((p) => p.id === id) ?? null;
  },
  async createProspects(input) {
    const rows = input.map((p) => ({ ...p, id: crypto.randomUUID(), created_at: nowIso() }));
    state().prospects.push(...rows);
    return rows;
  },
  async updateProspect(id, patch, de) {
    const p = state().prospects.find((x) => x.id === id);
    if (!p || (de && p.status !== de)) return null;
    return patchIn(state().prospects, id, patch, false);
  },

  async deleteProspect(id) {
    const s = state();
    s.prospects = s.prospects.filter((p) => p.id !== id);
  },

  async listProposals() {
    return [...state().proposals].sort(byNewest);
  },
  async getProposal(id) {
    return state().proposals.find((p) => p.id === id) ?? null;
  },
  async getProposalByToken(t) {
    return state().proposals.find((p) => p.token === t) ?? null;
  },
  async createProposal(input) {
    const row: Proposal = {
      ...input,
      id: crypto.randomUUID(),
      created_at: nowIso(),
      updated_at: nowIso(),
      token: token(),
      view_count: 0,
      viewed_at: null,
    };
    state().proposals.push(row);
    return row;
  },
  async updateProposal(id, patch) {
    return patchIn(state().proposals, id, patch);
  },
  async deleteProposal(id) {
    const s = state();
    s.proposals = s.proposals.filter((p) => p.id !== id);
  },

  async listContracts() {
    return [...state().contracts].sort(byNewest);
  },
  async getContract(id) {
    return state().contracts.find((c) => c.id === id) ?? null;
  },
  async getContractByToken(t) {
    return state().contracts.find((c) => c.token === t) ?? null;
  },
  async createContract(input) {
    const row: Contract = {
      ...input,
      id: crypto.randomUUID(),
      created_at: nowIso(),
      updated_at: nowIso(),
      token: token(),
      view_count: 0,
    };
    state().contracts.push(row);
    return row;
  },
  async updateContract(id, patch) {
    return patchIn(state().contracts, id, patch);
  },
  async deleteContract(id) {
    const s = state();
    s.contracts = s.contracts.filter((c) => c.id !== id);
    s.revisions = s.revisions.filter((r) => r.contract_id !== id);
    s.receivables = s.receivables.filter((r) => r.contract_id !== id);
  },

  async listRevisions(contractId) {
    return state()
      .revisions.filter((r) => !contractId || r.contract_id === contractId)
      .sort(byNewest);
  },
  async createRevision(input) {
    const row: ContractRevision = {
      ...input,
      id: crypto.randomUUID(),
      created_at: nowIso(),
      status: "aberta",
      resolved_at: null,
    };
    state().revisions.push(row);
    return row;
  },
  async updateRevision(id, patch) {
    return patchIn(state().revisions, id, patch, false);
  },

  async listReceivables() {
    return [...state().receivables].sort((a, b) =>
      a.due_date.localeCompare(b.due_date)
    );
  },
  async createReceivables(input) {
    const rows = input.map((r) => ({
      ...r,
      id: crypto.randomUUID(),
      created_at: nowIso(),
    }));
    state().receivables.push(...rows);
    return rows;
  },
  async updateReceivable(id, patch) {
    return patchIn(state().receivables, id, patch, false);
  },
  async deleteReceivable(id) {
    const s = state();
    s.receivables = s.receivables.filter((r) => r.id !== id);
  },
};
