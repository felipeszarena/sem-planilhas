"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { salvarMeta } from "@/app/dashboard/rotinas/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { META_MAX, META_MIN, type Progresso } from "@/lib/meta";
import type { RotinaPesquisa } from "@/lib/rotinas";

function Barra({ rotulo, feito, meta }: { rotulo: string; feito: number; meta: number }) {
  const pct = Math.min(100, Math.round((feito / Math.max(1, meta)) * 100));
  return (
    <div className="grid gap-1.5">
      <div className="flex justify-between text-xs"><span className="text-muted-foreground">{rotulo}</span><span className="tabular-nums">{feito} de {meta}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={meta} aria-valuenow={feito}>
        <div className="h-full rounded-full bg-foreground transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Progresso de hoje contra a meta. Usado em Rotinas e na Prospecção. */
export function ProgressoDoDia({ meta, progresso }: { meta: number; progresso: Progresso }) {
  return <div className="grid gap-3 sm:grid-cols-2"><Barra rotulo="Pesquisadas hoje" feito={progresso.pesquisadas} meta={meta} /><Barra rotulo="Abordadas hoje" feito={progresso.abordadas} meta={meta} /></div>;
}

export function MetaDoDia({ meta: inicial, progresso, capacidade, alertaAtivo, aoDividir }: { meta: number; progresso: Progresso; capacidade: number; alertaAtivo: boolean; aoDividir: (r: RotinaPesquisa[]) => void }) {
  const [meta, setMeta] = useState(inicial);
  const [dividir, setDividir] = useState(true);
  const [ocupado, start] = useTransition();
  const valor = (v: string) => setMeta(Math.min(META_MAX, Math.max(META_MIN, Math.round(Number(v)) || META_MIN)));
  const salvar = () => start(async () => {
    const r = await salvarMeta(meta, dividir);
    if (!r.ok) return void toast.error(r.error);
    if (r.rotinas) aoDividir(r.rotinas);
    toast.success(r.info ?? "Salvo");
  });
  return (
    <section className="space-y-4 rounded-xl border border-border/60 bg-card p-5" aria-labelledby="meta-titulo">
      <div>
        <h2 id="meta-titulo" className="text-base font-medium">Meta do dia</h2>
        <p className="mt-1 text-sm text-muted-foreground">Quantas empresas pesquisar e abordar por dia. As pesquisas param quando batem a meta, e o alerta não manda além dela.</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <input type="range" min={META_MIN} max={META_MAX} step={1} value={meta} onChange={(e) => valor(e.target.value)} aria-label="Meta do dia" className="h-2 min-w-48 flex-1 cursor-pointer accent-foreground" />
        <label className="flex items-center gap-2 text-sm"><Input type="number" min={META_MIN} max={META_MAX} value={meta} onChange={(e) => valor(e.target.value)} aria-label="Meta do dia (número)" className="h-9 w-20 tabular-nums" />por dia</label>
      </div>
      <label className="flex items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={dividir} onChange={(e) => setDividir(e.target.checked)} className="size-4 accent-foreground" />Dividir a meta entre as pesquisas agendadas</label>
      {alertaAtivo && capacidade < meta && <p className="text-xs text-warning-text" role="status">O alerta, com a janela e o intervalo de hoje, manda até {capacidade} por dia. Aumente a janela ou as empresas por alerta para chegar a {meta}.</p>}
      <ProgressoDoDia meta={meta} progresso={progresso} />
      <Button type="button" onClick={salvar} disabled={ocupado || meta === inicial && !dividir}>{ocupado ? "Salvando…" : "Salvar meta"}</Button>
    </section>
  );
}
