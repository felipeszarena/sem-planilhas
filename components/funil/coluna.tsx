"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import { BotaoMais, EstadoVazio } from "@/components/os/base";
import { useMenu, type Acoes } from "@/components/os/menu-contexto";
import { cn } from "@/lib/utils";

const FASE = "text/fase-id";

/** Nome que vira campo: Enter ou sair salva, Esc cancela. */
export function NomeEditavel({ nome, onSalvar, onFechar }: { nome: string; onSalvar: (v: string) => void; onFechar: () => void }) {
  return (
    <input
      autoFocus
      defaultValue={nome}
      maxLength={40}
      aria-label={`Nome da fase ${nome}`}
      onFocus={(e) => e.target.select()}
      onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== nome && e.target.dataset.cancelado !== "1") onSalvar(v); onFechar(); }}
      onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.dataset.cancelado = "1"; if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }}
      className="h-7 min-w-0 flex-1 rounded-md border border-ring bg-background px-1.5 text-[13px] font-medium outline-none"
    />
  );
}

/**
 * Coluna do quadro. Recebe cartões arrastados; com `faseId`, o próprio título
 * arrasta para mudar a ordem. Botão direito e três pontos abrem o mesmo menu.
 */
export function ColunaFase({ titulo, ponto, n, total, vazio, acoes, faseId, onSoltarCartao, onSoltarFase, renomeando = false, onRenomear, onFecharNome, aceita, children }: {
  titulo: string; ponto: string; n: number; total?: string; vazio: string;
  acoes: () => Acoes;
  faseId?: string;
  /** Tipo do cartão que esta coluna aceita no arraste. */
  aceita: string;
  onSoltarCartao: (id: string) => void;
  onSoltarFase?: (id: string) => void;
  renomeando?: boolean;
  onRenomear: (v: string) => void;
  onFecharNome: () => void;
  children: ReactNode;
}) {
  const menu = useMenu();
  const [sobre, setSobre] = useState<"cartao" | "fase" | null>(null);
  const tipo = (e: DragEvent) => (e.dataTransfer.types.includes(aceita) ? "cartao" : onSoltarFase && e.dataTransfer.types.includes(FASE) ? "fase" : null);
  return (
    <section
      aria-label={titulo}
      onDragOver={(e) => { const t = tipo(e); if (t) { e.preventDefault(); setSobre(t); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSobre(null); }}
      onDrop={(e) => { const t = tipo(e); setSobre(null); if (!t) return; e.preventDefault(); if (t === "cartao") onSoltarCartao(e.dataTransfer.getData(aceita)); else onSoltarFase?.(e.dataTransfer.getData(FASE)); }}
      className={cn("w-64 shrink-0 grow snap-start space-y-2 rounded-xl p-1 transition-[background-color,box-shadow] duration-200 max-md:w-[80vw] max-md:grow-0", sobre === "cartao" && "bg-progress/5 ring-1 ring-progress/40", sobre === "fase" && "shadow-[inset_2px_0_0_var(--foreground)]")}
    >
      <header
        {...menu(acoes)}
        draggable={Boolean(faseId) && !renomeando}
        onDragStart={faseId ? (e) => { e.dataTransfer.setData(FASE, faseId); e.dataTransfer.effectAllowed = "move"; } : undefined}
        title={faseId && !renomeando ? "Arraste para mudar a ordem. Botão direito para editar" : undefined}
        className={cn("flex h-9 items-center gap-2 rounded-lg px-1.5", faseId && !renomeando && "cursor-grab hover:bg-secondary/40 active:cursor-grabbing")}
      >
        <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", ponto)} />
        {renomeando ? <NomeEditavel nome={titulo} onSalvar={onRenomear} onFechar={onFecharNome} /> : <h3 className="min-w-0 truncate text-[13px] font-medium">{titulo}</h3>}
        {!renomeando && <span className="text-xs tabular-nums text-muted-foreground">{n}</span>}
        {total && !renomeando && <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">{total}</span>}
        {!renomeando && <span className={cn("-mr-1", !total && "ml-auto")}><BotaoMais nome={`fase ${titulo}`} acoes={acoes} /></span>}
      </header>
      {children}
      {n === 0 && <EstadoVazio>{vazio}</EstadoVazio>}
    </section>
  );
}
