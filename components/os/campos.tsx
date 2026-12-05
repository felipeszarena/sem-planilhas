"use client";

import { useRef, useState, type ComponentType } from "react";
import { ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Campos e selos das fichas, vindos do sistema de origem. */
export const EASE = "ease-[cubic-bezier(0.23,1,0.32,1)]";

/** Quadradinho com a inicial da empresa (ou pessoa), cor estável pelo nome. */
export function Tile({ nome, size = 28, round = false }: { nome: string; size?: number; round?: boolean }) {
  const hue = [...nome].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 select-none items-center justify-center font-semibold text-white", round ? "rounded-full" : "rounded-md")}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42), background: `oklch(0.58 0.13 ${hue})` }}
    >
      {nome.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

type Icone = ComponentType<{ className?: string }>;

/** Linha do painel "Detalhes": ícone, rótulo e valor que vira campo ao clicar (Enter/blur salva, Esc cancela). */
export function CampoInline({
  icone: Icon,
  label,
  value,
  placeholder = "Adicionar",
  href,
  mono,
  display,
  disabled,
  onSave,
}: {
  icone: Icone;
  label: string;
  value: string | null | undefined;
  placeholder?: string;
  href?: string | null;
  mono?: boolean;
  /** Texto mostrado no lugar do valor cru (ex.: URL encurtada). */
  display?: string;
  disabled?: boolean;
  onSave: (v: string) => void;
}) {
  const [editando, setEditando] = useState(false);
  const cancelou = useRef(false);
  const atual = value ?? "";

  function fechar(v: string) {
    setEditando(false);
    if (cancelou.current) {
      cancelou.current = false;
      return;
    }
    if (v.trim() !== atual) onSave(v.trim());
  }

  return (
    <div className="grid min-h-8 grid-cols-[1.25rem_5.25rem_1fr] items-center gap-x-2 text-[13px]">
      <Icon className="size-3.5 text-muted-foreground" />
      <span className="truncate text-muted-foreground">{label}</span>
      {editando ? (
        <Input
          autoFocus
          defaultValue={atual}
          disabled={disabled}
          aria-label={label}
          className="h-7 px-1.5 text-[13px]"
          onBlur={(e) => fechar(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              cancelou.current = true;
              e.currentTarget.blur();
            }
          }}
        />
      ) : (
        <span className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setEditando(true)}
            className={cn(
              "-mx-1.5 min-w-0 flex-1 truncate rounded-md px-1.5 py-1 text-left outline-none transition-colors duration-150 hover:bg-secondary/70 focus-visible:ring-2 focus-visible:ring-ring/50",
              mono && "font-mono text-xs",
              !atual && "text-muted-foreground/70"
            )}
            title={atual || undefined}
          >
            {atual ? (display ?? atual) : placeholder}
          </button>
          {href && atual && (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Abrir ${label}`}
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-150 hover:bg-secondary/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ExternalLink className="size-3.5" />
            </a>
          )}
        </span>
      )}
    </div>
  );
}

/** Linha do painel com uma data (AAAA-MM-DD): salva ao sair do campo ou no Enter; vazio limpa. */
export function CampoData({
  icone: Icon,
  label,
  value,
  hint,
  disabled,
  onSave,
}: {
  icone: Icone;
  label: string;
  value: string | null | undefined;
  /** Texto curto ao lado da data (ex.: "em 3 dias"), com o tom já aplicado. */
  hint?: React.ReactNode;
  disabled?: boolean;
  onSave: (v: string | null) => void;
}) {
  const atual = value?.slice(0, 10) ?? "";
  return (
    <div className="grid min-h-8 grid-cols-[1.25rem_5.25rem_1fr] items-center gap-x-2 text-[13px]">
      <Icon className="size-3.5 text-muted-foreground" />
      <span className="truncate text-muted-foreground">{label}</span>
      <span className="flex min-w-0 items-center gap-2">
        <Input
          type="date"
          key={atual}
          defaultValue={atual}
          disabled={disabled}
          aria-label={label}
          className="h-7 w-[9.5rem] px-1.5 text-[13px]"
          // Data incompleta chega vazia no onChange; por isso salva só no blur.
          onBlur={(e) => {
            const v = e.target.value;
            if (v !== atual && (v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v))) onSave(v || null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
        {hint && <span className="min-w-0 truncate text-xs">{hint}</span>}
      </span>
    </div>
  );
}

/** Linha do painel com um controle pronto (select) no lugar do valor. */
export function LinhaDetalhe({ icone: Icon, label, children }: { icone: Icone; label: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-8 grid-cols-[1.25rem_5.25rem_1fr] items-center gap-x-2 text-[13px]">
      <Icon className="size-3.5 text-muted-foreground" />
      <span className="truncate text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** "linkedin.com/in/fulano" a partir de https://www.linkedin.com/in/fulano/ */
export const urlCurta = (u: string | null | undefined) => (u ? u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") : "");

