"use client";
import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { BotaoMais, EstadoVazio, PAINEL } from "@/components/os/base";
import { useMenu, type Acoes } from "@/components/os/menu-contexto";
import { cn } from "@/lib/utils";

export interface Coluna<T> { label: string; valor?: (x: T) => string | number | null; celula: (x: T) => ReactNode; direita?: boolean }

/** Tabela do OS: clique abre, título ordena, botão direito abre o menu. */
export function Tabela<T extends { id: string }>({ linhas, colunas, nome, acoes, onAbrir, vazio }: { linhas: T[]; colunas: Coluna<T>[]; nome: (x: T) => string; acoes: (x: T) => Acoes; onAbrir: (id: string) => void; vazio: string }) {
  const menu = useMenu();
  const [ordem, setOrdem] = useState<{ i: number; d: 1 | -1 } | null>(null);
  const v = ordem && colunas[ordem.i].valor;
  const lista = v ? [...linhas].sort((a, b) => { const [x, y] = [v(a), v(b)]; if (x === y) return 0; if (x === null) return 1; if (y === null) return -1; return (typeof x === "string" ? x.localeCompare(String(y), "pt-BR") : x - Number(y)) * ordem.d; }) : linhas;
  if (!linhas.length) return <EstadoVazio>{vazio}</EstadoVazio>;
  return (
    <div className={cn(PAINEL, "relative overflow-x-auto p-1")}><table className="w-full min-w-[46rem] border-separate border-spacing-y-px text-[13px]">
      <thead><tr>{colunas.map((c, i) => <th key={c.label} scope="col" aria-sort={ordem?.i === i ? (ordem.d === 1 ? "ascending" : "descending") : undefined} className={cn("h-9 px-3 text-left text-xs font-normal text-muted-foreground", c.direita && "text-right")}>{c.valor ? <button type="button" onClick={() => setOrdem(ordem?.i === i ? (ordem.d === 1 ? { i, d: -1 } : null) : { i, d: 1 })} className="inline-flex items-center gap-1 hover:text-foreground">{c.label}{ordem?.i === i && (ordem.d === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}</button> : c.label}</th>)}<th className="w-10"><span className="sr-only">Ações</span></th></tr></thead>
      <tbody>{lista.map((x) => <tr key={x.id} {...menu(() => acoes(x))} onClick={() => onAbrir(x.id)} className="group cursor-pointer [&>td]:h-12 [&>td]:bg-card [&>td]:px-3 [&>td]:transition-colors hover:[&>td]:bg-secondary/70 [&>td:first-child]:rounded-l-xl [&>td:last-child]:rounded-r-xl">{colunas.map((c, i) => <td key={c.label} className={cn("max-w-64 truncate", c.direita && "text-right tabular-nums")}>{i === 0 ? <button type="button" onClick={(e) => { e.stopPropagation(); onAbrir(x.id); }} className="max-w-full truncate text-left outline-none focus-visible:underline">{c.celula(x)}</button> : c.celula(x)}</td>)}<td className="!px-1"><BotaoMais nome={nome(x)} acoes={() => acoes(x)} /></td></tr>)}</tbody>
    </table></div>
  );
}
