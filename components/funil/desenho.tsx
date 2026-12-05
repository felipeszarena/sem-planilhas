"use client";

import type { ComponentProps } from "react";
import { useMenu, type Acoes } from "@/components/os/menu-contexto";
import type { FunilModelo } from "@/lib/funil-flow";
import { sourceLabel } from "@/lib/types";

const W = 1120;
const NO_W = 168;
const NO_H = 32;
const PASSO = 50;
const COLS = [20, 290, 570, 880];

type No = { id: string; x: number; y: number; label: string; valor: string; vazio: boolean; fase?: string };

/**
 * O desenho do funil, com as fases da pessoa: prospecção, origens,
 * fases da venda, pós-venda e a volta da indicação. A espessura acompanha o
 * volume. Botão direito numa fase abre o mesmo menu do quadro.
 */
export function DesenhoFunil({ m, acoesFase, onAbrirFase }: { m: FunilModelo; acoesFase: (id: string) => Acoes; onAbrirFase: (id: string) => void }) {
  const menu = useMenu();
  const origens = m.origens.slice(0, 7);
  const linhas = Math.max(m.prospeccao.length, origens.length, m.etapas.length, m.posVenda.length, 4);
  const H = 60 + linhas * PASSO + 56;
  // Cada coluna centralizada na altura da maior.
  const y = (i: number, n: number) => 44 + ((linhas - n) * PASSO) / 2 + i * PASSO;
  const nos: No[] = [
    ...m.prospeccao.map((p, i) => ({ id: `p-${p.id}`, x: COLS[0], y: y(i, m.prospeccao.length), label: p.nome, valor: String(p.n), vazio: !p.n })),
    ...origens.map((o, i) => ({ id: `o-${o.key}`, x: COLS[1], y: y(i, origens.length), label: sourceLabel(o.key), valor: String(o.total), vazio: false })),
    ...m.etapas.map((e, i) => ({ id: `e-${e.id}`, x: COLS[2], y: y(i, m.etapas.length), label: e.nome, valor: `${e.chegaram}${e.taxa === null ? "" : ` · ${Math.round(e.taxa * 100)}%`}`, vazio: !e.chegaram, fase: e.id })),
    ...m.posVenda.map((e, i) => ({ id: `x-${e.id}`, x: COLS[3], y: y(i, m.posVenda.length), label: e.nome, valor: String(e.n), vazio: !e.n })),
  ];
  const no = Object.fromEntries(nos.map((n) => [n.id, n]));
  const ligas: { de: string; para: string; peso: number }[] = [
    ...m.prospeccao.slice(1).map((p, i) => ({ de: `p-${m.prospeccao[i].id}`, para: `p-${p.id}`, peso: p.n })),
    { de: "p-lead", para: "o-prospeccao", peso: m.prospeccao.at(-1)!.n },
    ...origens.map((o) => ({ de: `o-${o.key}`, para: `e-${m.etapas[0].id}`, peso: o.total })),
    ...m.etapas.slice(1).map((e, i) => ({ de: `e-${m.etapas[i].id}`, para: `e-${e.id}`, peso: e.chegaram })),
    ...m.posVenda.map((e) => ({ de: "e-ganho", para: `x-${e.id}`, peso: e.n })),
  ];
  const max = Math.max(1, ...ligas.map((l) => l.peso));
  const largura = (p: number) => 1 + (p / max) * 10;
  const volta = no["x-indicacao"] && no["o-indicacao"];

  return (
    <figure className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-border/60 bg-card/40 p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full min-w-[56rem]" role="group" aria-label="Desenho do funil. Os mesmos números estão na tabela abaixo">
          {["Prospecção", "De onde vêm", "Fases da venda", "Depois da venda"].map((t, i) => <text key={t} x={COLS[i]} y={22} className="fill-muted-foreground text-[12px]">{t}</text>)}
          <g fill="none" className="stroke-foreground/25">
            {ligas.map((l) => {
              const a = no[l.de];
              const b = no[l.para];
              if (!a || !b) return null;
              const [ya, yb] = [a.y + NO_H / 2, b.y + NO_H / 2];
              const dash = l.peso ? undefined : "4 4";
              const d = a.x === b.x ? `M ${a.x} ${ya} H ${a.x - 9} V ${yb} H ${b.x}` : `M ${a.x + NO_W} ${ya} C ${(a.x + NO_W + b.x) / 2} ${ya}, ${(a.x + NO_W + b.x) / 2} ${yb}, ${b.x} ${yb}`;
              return <path key={`${l.de}-${l.para}`} d={d} strokeWidth={a.x === b.x ? Math.min(largura(l.peso), 6) : largura(l.peso)} strokeDasharray={dash} strokeLinejoin="round" strokeLinecap="round" style={{ transition: "stroke-width .4s cubic-bezier(.16,1,.3,1)" }} />;
            })}
            {volta && <path d={`M ${no["x-indicacao"].x + NO_W} ${no["x-indicacao"].y + NO_H / 2} C ${W - 4} ${no["x-indicacao"].y + NO_H / 2}, ${W - 4} ${H - 30}, ${COLS[3]} ${H - 30} L ${no["o-indicacao"].x + NO_W + 34} ${H - 30} C ${no["o-indicacao"].x + NO_W + 16} ${H - 30}, ${no["o-indicacao"].x + NO_W + 16} ${no["o-indicacao"].y + NO_H / 2 + 8}, ${no["o-indicacao"].x + NO_W} ${no["o-indicacao"].y + NO_H / 2 + 8}`} strokeWidth={largura(m.indicacoes)} strokeDasharray="5 5" className="stroke-accent-violet/60" />}
          </g>
          {nos.map((n) => {
            const fase = n.fase;
            return (
              <g key={n.id} transform={`translate(${n.x} ${n.y})`}
                {...(fase && {
                  ...(menu(() => acoesFase(fase)) as unknown as ComponentProps<"g">),
                  role: "button", tabIndex: 0, "aria-label": `${n.label}: ${n.valor}. Abrir no quadro`, className: "group cursor-pointer outline-none",
                  onClick: () => onAbrirFase(fase),
                })}>
                <title>{n.label}</title>
                <rect width={NO_W} height={NO_H} rx={8} strokeDasharray={n.vazio ? "4 3" : undefined} className={`${n.vazio ? "fill-background stroke-border" : fase === "ganho" ? "fill-success/10 stroke-success/50" : "fill-card stroke-foreground/40"} transition-colors ${fase ? "group-hover:stroke-foreground group-focus-visible:stroke-[#4679EA]" : ""}`} />
                <text x={10} y={20} className={`text-[12px] ${n.vazio ? "fill-muted-foreground" : "fill-foreground"}`}>{n.label.length > 16 ? `${n.label.slice(0, 15)}…` : n.label}</text>
                <text x={NO_W - 10} y={20} textAnchor="end" className="fill-muted-foreground text-[12px] tabular-nums">{n.valor}</text>
              </g>
            );
          })}
          {volta && <text x={(COLS[1] + COLS[3]) / 2} y={H - 10} className="fill-accent-violet-text text-[12px]">Indicação de cliente vira lead novo</text>}
        </svg>
      </div>
      <figcaption className="text-xs text-muted-foreground">Quanto mais grossa a linha, mais gente passou. Tracejado: ninguém ainda. A porcentagem é quem veio da fase anterior. {m.perdidos > 0 && `${m.perdidos} fora do desenho, como perdidos. `}{m.passagens === 0 ? "Calculado pelas fases atuais." : ""}</figcaption>
      <details className="rounded-xl border border-border/60 px-4 py-3 text-sm">
        <summary className="cursor-pointer text-sm">Ver os números em tabela</summary>
        <div className="overflow-x-auto"><table className="mt-3 w-full min-w-[30rem] text-sm"><thead><tr className="text-left text-xs text-muted-foreground">{["Fase", "Agora", "Chegaram", "Passagem", "Dias na fase"].map((t, i) => <th key={t} scope="col" className={`py-1.5 font-normal ${i ? "text-right" : ""}`}>{t}</th>)}</tr></thead>
          <tbody className="divide-y divide-border/60">{m.etapas.map((e) => <tr key={e.id}><th scope="row" className="py-2 text-left font-normal">{e.nome}</th><td className="text-right tabular-nums">{e.agora}</td><td className="text-right tabular-nums">{e.chegaram}</td><td className="text-right tabular-nums">{e.taxa === null ? "" : `${Math.round(e.taxa * 100)}%`}</td><td className="text-right tabular-nums">{e.dias === null ? "sem dados" : e.dias.toLocaleString("pt-BR")}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
