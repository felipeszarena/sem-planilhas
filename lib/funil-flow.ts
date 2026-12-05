/** Números do desenho do funil: prospecção → origens → fases → pós-venda → indicação. Puro. */
import { faseDoLead, posDoLead, type Funil } from "./funil.ts";
import type { Prospect } from "./prospeccao.ts";
import type { Activity, Lead } from "./types.ts";

const DIA = 864e5;
export interface FunilModelo {
  prospeccao: { id: string; nome: string; n: number }[];
  origens: { key: string; total: number; ganhos: number }[];
  etapas: { id: string; nome: string; agora: number; chegaram: number; taxa: number | null; dias: number | null }[];
  posVenda: { id: string; nome: string; n: number }[];
  indicacoes: number;
  perdidos: number;
  passagens: number;
}

type Passagem = Pick<Activity, "lead_id" | "created_at" | "kind" | "from_stage" | "to_stage">;

/** Média de dias entre entrar e sair da fase, só com passagens registradas. */
function diasNaFase(id: string, porLead: Map<string, Passagem[]>): number | null {
  const ds: number[] = [];
  for (const ps of porLead.values())
    ps.forEach((p, i) => {
      const sai = ps[i + 1];
      if (p.to_stage === id && sai) ds.push((Date.parse(sai.created_at) - Date.parse(p.created_at)) / DIA);
    });
  return ds.length ? Math.round((ds.reduce((a, b) => a + b, 0) / ds.length) * 10) / 10 : null;
}

export function modeloDoFunil(f: Funil, leads: Pick<Lead, "id" | "stage" | "source" | "pos_venda">[], prospects: Pick<Prospect, "status">[], atividades: Passagem[]): FunilModelo {
  const fases = leads.map((l) => ({ ...l, stage: faseDoLead(f, l.stage) }));
  const ativos = fases.filter((l) => l.stage !== "perdido");
  const ganhos = ativos.filter((l) => l.stage === "ganho");
  const ordem = [...f.fases.map((x) => x.id), "ganho"];
  const trans = atividades.filter((a) => a.kind === "stage" && a.to_stage).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const porLead = Map.groupBy(trans, (t) => t.lead_id);
  const etapas = ordem.map((id, i) => ({
    id, nome: id === "ganho" ? f.ganho : f.fases[i].nome,
    agora: ativos.filter((l) => l.stage === id).length,
    chegaram: ativos.filter((l) => ordem.indexOf(l.stage) >= i).length,
    taxa: null as number | null,
    dias: id === "ganho" ? null : diasNaFase(id, porLead),
  }));
  etapas.forEach((e, i) => { if (i && etapas[i - 1].chegaram) e.taxa = e.chegaram / etapas[i - 1].chegaram; });
  const nome = (k: string, padrao: string) => f.prospeccao[k] ?? padrao;
  const conta = (...s: string[]) => prospects.filter((p) => s.includes(p.status)).length;
  return {
    prospeccao: [
      { id: "fila", nome: nome("fila", "Na fila"), n: conta("fila") },
      { id: "abordada", nome: nome("abordada", "Abordada"), n: conta("abordada", "respondeu", "lead") },
      { id: "respondeu", nome: nome("respondeu", "Respondeu"), n: conta("respondeu", "lead") },
      { id: "lead", nome: nome("lead", "Virou lead"), n: conta("lead") },
    ],
    origens: [...Map.groupBy(ativos, (l) => l.source)].map(([key, ls]) => ({ key, total: ls.length, ganhos: ls.filter((l) => l.stage === "ganho").length })).sort((a, b) => b.total - a.total),
    etapas,
    posVenda: f.posVenda.map((p) => ({ ...p, n: ganhos.filter((l) => posDoLead(f, l) === p.id).length })),
    indicacoes: ativos.filter((l) => l.source === "indicacao").length,
    perdidos: fases.length - ativos.length,
    passagens: trans.length,
  };
}
