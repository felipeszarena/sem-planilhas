/**
 * Pipeline comercial — adaptado do sistema de origem às etapas do
 * Sem Planilhas: probabilidade por etapa, valor ponderado, próximo passo
 * com prazo, previsão por mês de fechamento e os números do topo do funil.
 * Puro, sem imports de servidor: as regras rodam nos testes.
 */

import type { Activity, Lead, LeadStage } from "./types.ts";
import { diaLocal, diaValido, diasAte, diasEntre, mesDoDia, paraDia, rotuloMes, somaMeses } from "./dias.ts";

/** Chance de fechar quando o lead não tem a sua: sobe com a etapa. */
export const PROBABILIDADE_PADRAO: Record<string, number> = {
  novo: 10,
  contato: 20,
  proposta: 50,
  negociacao: 70,
  ganho: 100,
  perdido: 0,
};

/** Janela da taxa de ganho e dos dias para fechar. */
export const JANELA_GANHO_DIAS = 90;

export type LeadPipeline = Pick<Lead, "id" | "stage" | "value" | "created_at"> &
  Partial<Pick<Lead, "name" | "company" | "probabilidade" | "fechamento_previsto" | "proximo_passo" | "proximo_passo_em">>;

/** Negócio ainda em jogo (não ganho nem perdido). */
export const leadAberto = (l: Pick<Lead, "stage">) => l.stage !== "ganho" && l.stage !== "perdido";

/** Probabilidade de fechar, 0 a 100. Ganho é 100 e perdido é 0, sempre. */
export function probabilidadeDoLead(l: Pick<LeadPipeline, "stage" | "probabilidade">): number {
  if (l.stage === "ganho") return 100;
  if (l.stage === "perdido") return 0;
  const p = l.probabilidade;
  if (typeof p === "number" && Number.isFinite(p)) return Math.min(100, Math.max(0, Math.round(p)));
  return PROBABILIDADE_PADRAO[l.stage] ?? 0;
}

/** A probabilidade foi ajustada à mão (e não é o padrão da etapa). */
export const probabilidadeAjustada = (l: Pick<LeadPipeline, "stage" | "probabilidade">) =>
  leadAberto(l) && typeof l.probabilidade === "number" && Number.isFinite(l.probabilidade);

/** Valor × probabilidade. Sem valor, 0. */
export function valorPonderado(l: Pick<LeadPipeline, "stage" | "probabilidade" | "value">): number {
  return ((l.value ?? 0) * probabilidadeDoLead(l)) / 100;
}

/* ── Campos do pipeline vindos do painel ── */

export interface PatchPipeline {
  probabilidade?: number | null;
  fechamento_previsto?: string | null;
  proximo_passo?: string | null;
  proximo_passo_em?: string | null;
}

/**
 * Valida os campos do pipeline. Ausente fica de fora; null ou "" limpa;
 * valor inválido devolve erro em vez de gravar lixo.
 */
export function sanitizarPipeline(body: Record<string, unknown>): { patch: PatchPipeline } | { error: string } {
  const patch: PatchPipeline = {};
  const vazio = (v: unknown) => v === null || v === "";
  if ("probabilidade" in body) {
    const v = body.probabilidade;
    if (vazio(v)) patch.probabilidade = null;
    else if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100) patch.probabilidade = Math.round(v);
    else return { error: "Probabilidade deve ir de 0 a 100" };
  }
  for (const campo of ["fechamento_previsto", "proximo_passo_em"] as const) {
    if (!(campo in body)) continue;
    const v = body[campo];
    if (vazio(v)) patch[campo] = null;
    else if (diaValido(v)) patch[campo] = v;
    else return { error: "Data inválida" };
  }
  if ("proximo_passo" in body) {
    const v = body.proximo_passo;
    if (vazio(v)) patch.proximo_passo = null;
    else if (typeof v === "string") patch.proximo_passo = v.trim().slice(0, 500) || null;
    else return { error: "Próximo passo inválido" };
  }
  return { patch };
}

/* ── Próximo passo ── */

export interface ProximoPasso {
  texto: string;
  /** AAAA-MM-DD ou null. */
  prazo: string | null;
  /** Dias até o prazo; negativo = vencido. null sem prazo. */
  dias: number | null;
  estado: "vencido" | "hoje" | "em_dia" | "sem_prazo";
}

/** Próximo passo de um lead em jogo; null se não há texto ou o negócio acabou. */
export function proximoPassoDoLead(l: Pick<LeadPipeline, "stage" | "proximo_passo" | "proximo_passo_em">, agora: number): ProximoPasso | null {
  const texto = l.proximo_passo?.trim();
  if (!texto || !leadAberto(l)) return null;
  const prazo = paraDia(l.proximo_passo_em);
  const dias = diasAte(prazo, agora);
  const estado = dias === null ? "sem_prazo" : dias < 0 ? "vencido" : dias === 0 ? "hoje" : "em_dia";
  return { texto, prazo, dias, estado };
}

/* ── Histórico de etapas ── */

export type AtividadeDeEtapa = Pick<Activity, "lead_id" | "created_at" | "kind" | "from_stage" | "to_stage">;

export interface PassagemDeEtapa {
  de: LeadStage | null;
  para: LeadStage;
  quando: string;
}

/**
 * Mudanças de etapa de um lead, da mais recente para a mais antiga. Só
 * contam as atividades que gravam `to_stage` (desde a v1.0).
 */
export function historicoDeEtapas(atividades: AtividadeDeEtapa[], leadId: string): PassagemDeEtapa[] {
  return atividades
    .filter((a) => a.lead_id === leadId && a.kind === "stage" && a.to_stage)
    .map((a) => ({ de: a.from_stage ?? null, para: a.to_stage!, quando: a.created_at }))
    .sort((x, y) => y.quando.localeCompare(x.quando));
}

/* ── Números do topo do funil ── */

export interface ResumoPipeline {
  /** Leads em jogo. */
  abertos: number;
  /** Soma do valor dos leads em jogo. */
  pipelineAberto: number;
  /** Soma de valor × probabilidade dos leads em jogo. */
  ponderado: number;
  /** Ganhos e perdidos com desfecho na janela. */
  ganhos: number;
  perdidos: number;
  /** ganhos ÷ (ganhos + perdidos), 0 a 100; null sem desfecho na janela. */
  taxaGanho: number | null;
  /** Média de dias entre a entrada e o ganho, na janela; null sem ganho. */
  diasParaFechar: number | null;
}

/** Último dia em que o lead chegou à etapa atual (ganho ou perdido). */
function diaDoDesfecho(l: Pick<Lead, "id" | "stage">, atividades: AtividadeDeEtapa[]): string | null {
  const passagem = historicoDeEtapas(atividades, l.id).find((p) => p.para === l.stage);
  return passagem ? paraDia(passagem.quando) : null;
}

export function resumoPipeline(
  leads: LeadPipeline[],
  atividades: AtividadeDeEtapa[],
  agora: number,
  janela = JANELA_GANHO_DIAS
): ResumoPipeline {
  const abertos = leads.filter(leadAberto);
  const hoje = diaLocal(agora);
  let ganhos = 0;
  let perdidos = 0;
  const ciclos: number[] = [];
  for (const l of leads) {
    if (leadAberto(l)) continue;
    const desfecho = diaDoDesfecho(l, atividades);
    if (!desfecho) continue;
    const ha = diasEntre(desfecho, hoje);
    if (ha < 0 || ha > janela) continue;
    if (l.stage === "ganho") {
      ganhos++;
      const entrada = paraDia(l.created_at);
      if (entrada) ciclos.push(Math.max(0, diasEntre(entrada, desfecho)));
    } else {
      perdidos++;
    }
  }
  return {
    abertos: abertos.length,
    pipelineAberto: abertos.reduce((t, l) => t + (l.value ?? 0), 0),
    ponderado: abertos.reduce((t, l) => t + valorPonderado(l), 0),
    ganhos,
    perdidos,
    taxaGanho: ganhos + perdidos > 0 ? Math.round((ganhos / (ganhos + perdidos)) * 100) : null,
    diasParaFechar: ciclos.length > 0 ? Math.round(ciclos.reduce((a, b) => a + b, 0) / ciclos.length) : null,
  };
}

/* ── Previsão por mês de fechamento ── */

export interface GrupoPrevisao<L> {
  /** "AAAA-MM", "atrasados", "depois" ou "sem_data". */
  chave: string;
  rotulo: string;
  leads: L[];
  total: number;
  ponderado: number;
}

export interface Previsao<L> {
  /** Fechamento previsto já passou e o negócio segue aberto. */
  atrasados: GrupoPrevisao<L>;
  /** Do mês atual em diante, `meses` meses. */
  meses: GrupoPrevisao<L>[];
  /** Depois da janela. */
  depois: GrupoPrevisao<L>;
  semData: GrupoPrevisao<L>;
}

function grupo<L extends LeadPipeline>(chave: string, rotulo: string, leads: L[]): GrupoPrevisao<L> {
  const ordenados = [...leads].sort(
    (a, b) => (a.fechamento_previsto ?? "").localeCompare(b.fechamento_previsto ?? "") || valorPonderado(b) - valorPonderado(a)
  );
  return {
    chave,
    rotulo,
    leads: ordenados,
    total: leads.reduce((t, l) => t + (l.value ?? 0), 0),
    ponderado: leads.reduce((t, l) => t + valorPonderado(l), 0),
  };
}

/** Leads em jogo agrupados pelo mês de fechamento previsto. */
export function previsaoPorMes<L extends LeadPipeline>(leads: L[], agora: number, meses = 6): Previsao<L> {
  const hoje = diaLocal(agora);
  const mesAtual = mesDoDia(hoje);
  const chaves = Array.from({ length: Math.max(1, meses) }, (_, i) => somaMeses(mesAtual, i));
  const porMes = new Map<string, L[]>(chaves.map((k) => [k, []]));
  const atrasados: L[] = [];
  const depois: L[] = [];
  const semData: L[] = [];
  for (const l of leads) {
    if (!leadAberto(l)) continue;
    const dia = paraDia(l.fechamento_previsto);
    if (!dia) semData.push(l);
    else if (dia < hoje) atrasados.push(l);
    else (porMes.get(mesDoDia(dia)) ?? depois).push(l);
  }
  return {
    atrasados: grupo("atrasados", "Fechamento atrasado", atrasados),
    meses: chaves.map((k) => grupo(k, rotuloMes(k), porMes.get(k) ?? [])),
    depois: grupo("depois", `Depois de ${rotuloMes(chaves[chaves.length - 1])}`, depois),
    semData: grupo("sem_data", "Sem fechamento previsto", semData),
  };
}
