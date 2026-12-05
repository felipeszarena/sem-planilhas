"use client";

import type { ComponentType, ReactNode } from "react";
import { Ellipsis, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { SelectNative } from "@/components/dashboard/ui";
import { useAbrirMenu, type Acoes } from "@/components/os/menu-contexto";
import { cn } from "@/lib/utils";

/**
 * Peças únicas do OS (padrão de 02/12/2026): uma para cada função. A tela
 * importa daqui; a biblioteca por trás é detalhe. Vindas do sistema de origem.
 */

type Icone = ComponentType<{ className?: string }>;
const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

/* ── Superfícies ── */

/** Painel: um tom abaixo do fundo, agrupa linhas e cartões. */
export const PAINEL = "rounded-2xl bg-black/[0.035] dark:bg-black/30";
/** Linha dentro do painel. */
export const LINHA = "flex min-h-[52px] items-center gap-3 rounded-xl bg-card px-3 text-[13px] transition-colors hover:bg-secondary/70";
/** Cartão dentro da coluna do quadro. */
export const CARTAO = "flex w-full shrink-0 flex-col gap-2 rounded-xl bg-card p-3.5 text-left text-[13px] transition-colors hover:bg-secondary/70";
export const btnIcone = cn("grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground max-md:size-11", FOCO);
/** Ação principal: branca no escuro, preta no claro. Uma por tela. */
export const btnPrincipal = cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-[13px] font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50 max-md:h-11", FOCO);

/* ── Escolher uma visão, aba ou período ── */

export interface OpcaoSegmento<T extends string> {
  value: T;
  label: string;
  icon?: Icone;
  n?: number;
}

/** Controle segmentado em pílula. Setas ←/→ trocam. */
export function Segmento<T extends string>({ label, opcoes, valor, onChange, cheio = false }: { label: string; opcoes: OpcaoSegmento<T>[]; valor: T; onChange: (v: T) => void; cheio?: boolean }) {
  return (
    <div
      role="radiogroup"
      data-atalho="visao"
      aria-label={label}
      onKeyDown={(e) => {
        const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!passo) return;
        e.preventDefault();
        const i = (opcoes.findIndex((o) => o.value === valor) + passo + opcoes.length) % opcoes.length;
        onChange(opcoes[i].value);
        (e.currentTarget.children[i] as HTMLElement).focus();
      }}
      className={cn("flex w-fit min-w-0 max-w-full gap-0.5 overflow-x-auto rounded-full bg-secondary/60 p-[3px] [scrollbar-width:none]", cheio && "w-full")}
    >
      {opcoes.map((o) => {
        const ativo = o.value === valor;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={ativo}
            tabIndex={ativo ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn("inline-flex h-[26px] shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] transition-colors max-md:h-[38px]", FOCO, cheio && "flex-1", ativo ? "bg-foreground/20 text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {o.icon && <o.icon className="size-3.5" aria-hidden />}
            {o.label}
            {o.n !== undefined && <span className="text-xs text-muted-foreground">{o.n}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ── Topo da tela ── */

export function Busca({ valor, onChange, rotulo }: { valor: string; onChange: (v: string) => void; rotulo: string }) {
  return (
    <label className="flex h-8 w-52 min-w-0 items-center gap-2 rounded-full bg-secondary/60 px-3 text-[13px] text-muted-foreground focus-within:ring-2 focus-within:ring-ring/50 max-md:h-11 max-md:min-w-40 max-md:flex-1">
      <Search className="size-3.5 shrink-0" aria-hidden />
      <input type="search" data-atalho="buscar" value={valor} onChange={(e) => onChange(e.target.value)} placeholder={rotulo} aria-label={rotulo} className="w-full min-w-0 bg-transparent text-foreground outline-none placeholder:text-muted-foreground max-md:text-base" />
    </label>
  );
}

/** Botão redondo que abre o painel de filtros; o ponto azul avisa que algo saiu do padrão. */
export function BotaoVista({ aberto, mudou, onClick, rotulo = "Visualização" }: { aberto: boolean; mudou: boolean; onClick: () => void; rotulo?: string }) {
  return (
    <button
      type="button"
      aria-expanded={aberto}
      aria-label={`${rotulo}${mudou ? " (personalizada)" : ""}`}
      title="Filtros, ordem e o que mostrar"
      onClick={onClick}
      className={cn("relative grid size-8 shrink-0 place-items-center rounded-full transition-colors max-md:size-11", FOCO, aberto ? "bg-foreground/20" : "bg-secondary/60 text-muted-foreground hover:text-foreground")}
    >
      <SlidersHorizontal className="size-4" aria-hidden />
      {mudou && <span aria-hidden className="absolute right-0 top-0 size-2.5 rounded-full bg-[#4679EA] ring-2 ring-background" />}
    </button>
  );
}

/** Topo de toda tela: título à esquerda; visões, busca, filtros e a ação principal à direita. */
export function Cabecalho({ titulo, onNovo, rotuloNovo, children }: { titulo: string; onNovo?: () => void; /** Texto do botão: "Novo lead". */ rotuloNovo?: string; children?: ReactNode }) {
  return (
    <header className="flex min-h-8 flex-wrap items-center gap-2">
      <h2 className="mr-auto min-w-0 font-display text-2xl tracking-tight">{titulo}</h2>
      {(children || onNovo) && (
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 max-md:w-full">
          {children}
          {onNovo && (
            <button type="button" onClick={onNovo} data-atalho="novo" title="Atalho: N" className={btnPrincipal}>
              <Plus className="size-4" aria-hidden />
              {rotuloNovo}
            </button>
          )}
        </div>
      )}
    </header>
  );
}

export interface Numero {
  label: string;
  valor: string | number;
  alerta?: boolean;
  hint?: string;
}

/** Os números que importam na lista, numa linha de texto. */
export function Numeros({ itens }: { itens: (Numero | false | null)[] }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
      {itens.map((n) => n && (
        <span key={n.label} title={n.hint} className={cn(n.alerta && "text-danger-text")}>
          {n.label} <strong className={cn("font-medium tabular-nums", !n.alerta && "text-foreground")}>{n.valor}</strong>
        </span>
      ))}
    </p>
  );
}

/* ── Filtros ── */

export interface Filtro {
  label: string;
  /** Vazio = sem filtro. */
  valor: string;
  opcoes: { value: string; label: string }[];
  onChange: (v: string) => void;
  /** Controle a mais, embaixo (ex.: a data de "Num dia…"). */
  extra?: ReactNode;
}

/** Filtros ligados, cada um com o seu X. Nada ligado, nada na tela. */
export function FiltrosLigados({ filtros }: { filtros: Filtro[] }) {
  const ligados = filtros.filter((f) => f.valor);
  if (!ligados.length) return null;
  return (
    <div role="group" aria-label="Filtros ligados" className="flex flex-wrap items-center gap-2">
      {ligados.map((f) => (
        <button key={f.label} type="button" onClick={() => f.onChange("")} aria-label={`Tirar o filtro ${f.label}`} className={cn("inline-flex h-7 max-w-full items-center gap-1.5 rounded-full bg-secondary px-3 text-xs transition-colors hover:bg-secondary/70 max-md:h-11", FOCO)}>
          <span className="truncate">{f.label}: {f.opcoes.find((o) => o.value === f.valor)?.label ?? f.valor}</span>
          <X className="size-3 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      ))}
      <button type="button" onClick={() => ligados.forEach((f) => f.onChange(""))} className={cn("h-7 rounded-full px-2 text-xs text-muted-foreground hover:text-foreground max-md:h-11", FOCO)}>Limpar</button>
    </div>
  );
}

/** Painel de filtros ao lado do conteúdo. */
export function PainelFiltros({ filtros }: { filtros: Filtro[] }) {
  return (
    <aside aria-label="Filtros" className={cn(PAINEL, "h-fit w-full shrink-0 space-y-4 p-4 lg:w-64")}>
      <h2 className="text-[13px] font-medium">Filtros</h2>
      {filtros.map((f) => (
        <label key={f.label} className="block space-y-1.5 text-[13px] text-muted-foreground">
          {f.label}
          <SelectNative value={f.valor} onChange={(e) => f.onChange(e.target.value)} className="text-[13px] text-foreground max-md:h-11">
            <option value="">Todos</option>
            {f.opcoes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </SelectNative>
          {f.extra}
        </label>
      ))}
    </aside>
  );
}

/** Conteúdo com o painel de filtros ao lado (embaixo do topo, no celular). */
export function ComFiltros({ aberto, filtros, children }: { aberto: boolean; filtros: Filtro[]; children: ReactNode }) {
  return (
    <div className="flex gap-3 max-lg:flex-col-reverse">
      <div className="min-w-0 flex-1 space-y-3">{children}</div>
      {aberto && <PainelFiltros filtros={filtros} />}
    </div>
  );
}

/* ── Lista e quadro ── */

/** Três pontos: o mesmo menu do botão direito, para toque e teclado. */
export function BotaoMais({ nome, acoes }: { nome: string; acoes: () => Acoes }) {
  const abrir = useAbrirMenu();
  return (
    <button
      type="button"
      aria-label={`Ações de ${nome}`}
      aria-haspopup="menu"
      onClick={(e) => {
        e.stopPropagation();
        abrir(e, acoes);
      }}
      className={cn(btnIcone, "size-7")}
    >
      <Ellipsis className="size-4" aria-hidden />
    </button>
  );
}

/* ── Quadro do Comercial: colunas soltas sobre o fundo, cartões com borda ── */

export const CARTAO_SOLTO = cn(
  "group/card relative w-full rounded-lg border border-border/60 bg-card p-2.5 text-left transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-border hover:bg-secondary/40 focus-within:border-foreground/40"
);
/** Selo colorido do cartão; a cor vem de quem usa. */
export const SELO = "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] leading-3 max-md:text-xs";

/** Quadro que cabe quantas colunas houver: rola para o lado. */
export const QuadroSolto = ({ children }: { children: ReactNode }) => <div className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 md:-mx-6 md:scroll-px-6 md:px-6">{children}</div>;

export const EstadoVazio = ({ children }: { children: ReactNode }) => <p className="rounded-xl border border-dashed border-border/60 px-3 py-6 text-center text-xs text-muted-foreground">{children}</p>;
