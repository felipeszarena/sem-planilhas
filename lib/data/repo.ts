import type {
  Activity,
  Contract,
  ContractRevision,
  Lead,
  Proposal,
  Receivable,
  StudioSettings,
} from "@/lib/types";

import type { NovoProspect, Prospect } from "@/lib/prospeccao";

/**
 * Contrato único de dados — as telas nunca sabem se o dado vem do
 * Supabase do usuário ou do modo demo (memória). Ver `lib/data/index.ts`.
 */

export type NewLead = Omit<Lead, "id" | "created_at" | "updated_at">;
export type NewActivity = Omit<Activity, "id" | "created_at">;
export type NewProposal = Omit<
  Proposal,
  "id" | "created_at" | "updated_at" | "token" | "view_count" | "viewed_at"
>;
export type NewContract = Omit<
  Contract,
  "id" | "created_at" | "updated_at" | "token" | "view_count"
>;
export type NewReceivable = Omit<Receivable, "id" | "created_at">;
export type NewRevision = Omit<ContractRevision, "id" | "created_at" | "status" | "resolved_at">;

export interface Repo {
  kind: "supabase" | "demo";

  getSettings(): Promise<StudioSettings>;
  updateSettings(patch: Partial<StudioSettings>): Promise<StudioSettings>;

  listLeads(): Promise<Lead[]>;
  getLead(id: string): Promise<Lead | null>;
  createLead(input: NewLead): Promise<Lead>;
  updateLead(id: string, patch: Partial<Lead>): Promise<Lead | null>;
  deleteLead(id: string): Promise<void>;

  listActivities(leadId?: string): Promise<Activity[]>;
  addActivity(input: NewActivity): Promise<Activity>;

  listProspects(): Promise<Prospect[]>;
  getProspect(id: string): Promise<Prospect | null>;
  createProspects(input: NovoProspect[]): Promise<Prospect[]>;
  /** Só grava se o status ainda for `de`: dois cliques ao mesmo tempo, vale o primeiro. */
  updateProspect(id: string, patch: Partial<Prospect>, de?: Prospect["status"]): Promise<Prospect | null>;

  deleteProspect(id: string): Promise<void>;

  listProposals(): Promise<Proposal[]>;
  getProposal(id: string): Promise<Proposal | null>;
  getProposalByToken(token: string): Promise<Proposal | null>;
  createProposal(input: NewProposal): Promise<Proposal>;
  updateProposal(id: string, patch: Partial<Proposal>): Promise<Proposal | null>;
  deleteProposal(id: string): Promise<void>;

  listContracts(): Promise<Contract[]>;
  getContract(id: string): Promise<Contract | null>;
  getContractByToken(token: string): Promise<Contract | null>;
  createContract(input: NewContract): Promise<Contract>;
  updateContract(id: string, patch: Partial<Contract>): Promise<Contract | null>;
  deleteContract(id: string): Promise<void>;

  /** Pedidos de revisão do cliente; sem id, todos (mais recentes primeiro). */
  listRevisions(contractId?: string): Promise<ContractRevision[]>;
  createRevision(input: NewRevision): Promise<ContractRevision>;
  updateRevision(id: string, patch: Partial<ContractRevision>): Promise<ContractRevision | null>;

  listReceivables(): Promise<Receivable[]>;
  createReceivables(input: NewReceivable[]): Promise<Receivable[]>;
  updateReceivable(
    id: string,
    patch: Partial<Receivable>
  ): Promise<Receivable | null>;
  deleteReceivable(id: string): Promise<void>;
}
