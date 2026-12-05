import "server-only";
import {
  dbDelete,
  dbInsert,
  dbSelect,
  dbUpdate,
  dbUpsert,
} from "@/lib/db";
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
import type { Prospect } from "@/lib/prospeccao";
import type { Repo } from "./repo";

/**
 * Adaptador Supabase (REST + service key). Tabelas criadas por
 * `supabase/migrations/0001_init.sql`; RLS ligado sem policies — só o
 * servidor lê/escreve.
 */

const eq = (v: string) => `eq.${encodeURIComponent(v)}`;

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

export const supabaseRepo: Repo = {
  kind: "supabase",

  async getSettings() {
    const row = first(
      await dbSelect<StudioSettings>("settings", "id=eq.studio&select=*")
    );
    return { ...DEFAULT_SETTINGS, ...(row ?? {}) };
  },
  async updateSettings(patch) {
    const row = await dbUpsert<StudioSettings>("settings", {
      ...patch,
      id: "studio",
    });
    return { ...DEFAULT_SETTINGS, ...row };
  },

  listLeads: () => dbSelect<Lead>("leads", "select=*&order=created_at.desc"),
  async getLead(id) {
    return first(await dbSelect<Lead>("leads", `id=${eq(id)}&select=*`));
  },
  createLead: (input) => dbInsert<Lead>("leads", input),
  async updateLead(id, patch) {
    return first(
      await dbUpdate<Lead>("leads", `id=${eq(id)}`, {
        ...patch,
        updated_at: new Date().toISOString(),
      })
    );
  },
  deleteLead: (id) => dbDelete("leads", `id=${eq(id)}`),

  listActivities: (leadId) =>
    dbSelect<Activity>(
      "activities",
      `${leadId ? `lead_id=${eq(leadId)}&` : ""}select=*&order=created_at.desc&limit=500`
    ),
  addActivity: (input) => dbInsert<Activity>("activities", input),

  listProspects: () => dbSelect<Prospect>("prospects", "select=*&order=created_at.desc&limit=1000"),
  async getProspect(id) {
    return first(await dbSelect<Prospect>("prospects", `id=${eq(id)}&select=*`));
  },
  createProspects: (input) => Promise.all(input.map((p) => dbInsert<Prospect>("prospects", p))),
  async updateProspect(id, patch, de) {
    return first(await dbUpdate<Prospect>("prospects", `id=${eq(id)}${de ? `&status=${eq(de)}` : ""}`, patch));
  },

  deleteProspect: (id) => dbDelete("prospects", `id=${eq(id)}`),

  listProposals: () =>
    dbSelect<Proposal>("proposals", "select=*&order=created_at.desc"),
  async getProposal(id) {
    return first(await dbSelect<Proposal>("proposals", `id=${eq(id)}&select=*`));
  },
  async getProposalByToken(token) {
    return first(
      await dbSelect<Proposal>("proposals", `token=${eq(token)}&select=*`)
    );
  },
  createProposal: (input) => dbInsert<Proposal>("proposals", input),
  async updateProposal(id, patch) {
    return first(
      await dbUpdate<Proposal>("proposals", `id=${eq(id)}`, {
        ...patch,
        updated_at: new Date().toISOString(),
      })
    );
  },
  deleteProposal: (id) => dbDelete("proposals", `id=${eq(id)}`),

  listContracts: () =>
    dbSelect<Contract>("contracts", "select=*&order=created_at.desc"),
  async getContract(id) {
    return first(await dbSelect<Contract>("contracts", `id=${eq(id)}&select=*`));
  },
  async getContractByToken(token) {
    return first(
      await dbSelect<Contract>("contracts", `token=${eq(token)}&select=*`)
    );
  },
  createContract: (input) => dbInsert<Contract>("contracts", input),
  async updateContract(id, patch) {
    return first(
      await dbUpdate<Contract>("contracts", `id=${eq(id)}`, {
        ...patch,
        updated_at: new Date().toISOString(),
      })
    );
  },
  deleteContract: (id) => dbDelete("contracts", `id=${eq(id)}`),

  listRevisions: (contractId) =>
    dbSelect<ContractRevision>(
      "contract_revisions",
      `${contractId ? `contract_id=${eq(contractId)}&` : ""}select=*&order=created_at.desc`
    ),
  createRevision: (input) => dbInsert<ContractRevision>("contract_revisions", input),
  async updateRevision(id, patch) {
    return first(await dbUpdate<ContractRevision>("contract_revisions", `id=${eq(id)}`, patch));
  },

  listReceivables: () =>
    dbSelect<Receivable>("receivables", "select=*&order=due_date.asc"),
  async createReceivables(input) {
    if (input.length === 0) return [];
    const res = await dbInsert<Receivable | Receivable[]>("receivables", input);
    // dbInsert devolve a 1ª linha; relê para devolver todas.
    void res;
    const contractId = input[0].contract_id;
    return contractId
      ? dbSelect<Receivable>(
          "receivables",
          `contract_id=${eq(contractId)}&select=*&order=due_date.asc`
        )
      : [];
  },
  async updateReceivable(id, patch) {
    return first(
      await dbUpdate<Receivable>("receivables", `id=${eq(id)}`, patch)
    );
  },
  deleteReceivable: (id) => dbDelete("receivables", `id=${eq(id)}`),
};
