/**
 * Resumo diário por e-mail: como foi o dia anterior (pesquisa, abordagem,
 * respostas, propostas, contratos, dinheiro) e o que espera hoje.
 * Regras puras: `agora` sempre por parâmetro.
 */
import { filaDoDia, paraRetomar, type Prospect } from "./prospeccao.ts";
import { FUSO_PADRAO, relogio } from "./rotinas.ts";
import type { Contract, Lead, Proposal, Receivable } from "./types.ts";

export interface ResumoConfig { ativo: boolean; hora: number }
export const RESUMO_PADRAO: ResumoConfig = { ativo: false, hora: 7 };

export function lerResumo(raw: unknown): ResumoConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const h = Math.round(Number(r.hora));
  return { ativo: r.ativo === true, hora: Number.isInteger(h) && h >= 0 && h <= 23 ? h : RESUMO_PADRAO.hora };
}

/** Já é hora e ainda não foi hoje? `enviadoEm` é o dia (AAAA-MM-DD) do último envio. */
export function resumoDevido(cfg: ResumoConfig, enviadoEm: string | null | undefined, agora: number, fuso = FUSO_PADRAO): boolean {
  const { hora, data } = relogio(agora, fuso);
  return cfg.ativo && hora >= cfg.hora && enviadoEm !== data;
}

export interface Dados { prospects: Prospect[]; leads: Lead[]; proposals: Proposal[]; contracts: Contract[]; receivables: Receivable[] }

export interface NumerosDoResumo {
  dia: string;
  pesquisadas: number;
  abordadas: number;
  respostas: number;
  viraram_lead: number;
  propostas_enviadas: number;
  propostas_aceitas: number;
  contratos_assinados: number;
  recebido: number;
  fila_hoje: number;
  retomar_hoje: number;
  vencido: number;
}

/** Os números de ontem (no fuso da pessoa) e o que está esperando hoje. */
export function numerosDoResumo(d: Dados, agora: number, fuso = FUSO_PADRAO): NumerosDoResumo {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" });
  const diaDe = (iso: string | null | undefined) => (iso && !Number.isNaN(Date.parse(iso)) ? fmt.format(new Date(iso)) : "");
  const hoje = relogio(agora, fuso).data;
  const dia = relogio(agora - 864e5, fuso).data;
  const em = (iso: string | null | undefined) => diaDe(iso) === dia;
  // Cada ação do dia deixa uma nota datada na ficha (lib/acoes).
  const acaoNoDia = (p: Prospect, texto: string) => (p.notas ?? []).some((n) => n.tipo === "acao" && n.texto.startsWith(texto) && em(n.em));
  const abertas = d.receivables.filter((r) => r.status !== "pago" && r.status !== "cancelado");
  return {
    dia,
    pesquisadas: d.prospects.filter((p) => em(p.created_at)).length,
    abordadas: d.prospects.filter((p) => acaoNoDia(p, "Abordou")).length,
    respostas: d.prospects.filter((p) => acaoNoDia(p, "Recebeu resposta")).length,
    viraram_lead: d.leads.filter((l) => l.source === "prospeccao" && em(l.created_at)).length,
    propostas_enviadas: d.proposals.filter((p) => em(p.sent_at)).length,
    propostas_aceitas: d.proposals.filter((p) => em(p.accepted_at)).length,
    contratos_assinados: d.contracts.filter((c) => em(c.signed_at)).length,
    recebido: d.receivables.filter((r) => r.status === "pago" && em(r.paid_at)).reduce((s, r) => s + Number(r.amount), 0),
    fila_hoje: filaDoDia(d.prospects, agora).length,
    retomar_hoje: paraRetomar(d.prospects, agora).length,
    vencido: abertas.filter((r) => r.due_date.slice(0, 10) < hoje).reduce((s, r) => s + Number(r.amount), 0),
  };
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/** Assunto e linhas do e-mail. */
export function textoDoResumo(n: NumerosDoResumo, meta: number): { assunto: string; titulo: string; linhas: string[] } {
  const linhas = [
    `Pesquisa: ${n.pesquisadas} ${n.pesquisadas === 1 ? "empresa nova" : "empresas novas"} (meta de ${meta}).`,
    `Abordagem: ${n.abordadas} ${n.abordadas === 1 ? "empresa abordada" : "empresas abordadas"} (meta de ${meta}).`,
    `Respostas: ${n.respostas}${n.viraram_lead ? `, e ${n.viraram_lead} ${n.viraram_lead === 1 ? "virou lead" : "viraram lead"}` : ""}.`,
    `Propostas: ${n.propostas_enviadas} ${n.propostas_enviadas === 1 ? "enviada" : "enviadas"} e ${n.propostas_aceitas} ${n.propostas_aceitas === 1 ? "aceita" : "aceitas"}.`,
    ...(n.contratos_assinados ? [`Contratos assinados: ${n.contratos_assinados}.`] : []),
    ...(n.recebido ? [`Recebido: ${brl(n.recebido)}.`] : []),
    `Hoje: ${n.fila_hoje} na fila para abordar${n.retomar_hoje ? ` e ${n.retomar_hoje} para retomar` : ""}.`,
    ...(n.vencido ? [`Em atraso: ${brl(n.vencido)} em parcelas vencidas.`] : []),
  ];
  const destaque = n.respostas ? `${n.respostas} ${n.respostas === 1 ? "resposta" : "respostas"}` : `${n.abordadas} ${n.abordadas === 1 ? "abordagem" : "abordagens"}`;
  return { assunto: `Resumo de ${dataCurta(n.dia)}: ${destaque}`, titulo: `Como foi ${dataCurta(n.dia)}`, linhas };
}
