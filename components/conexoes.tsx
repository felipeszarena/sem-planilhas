"use client";
import { useTransition } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { simularConexao } from "@/app/dashboard/prospeccao/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Escolha de IA ou canal. No demo, marca como conectado sem falar com o serviço. */
export function Conexao({ tipo, opcoes, atual, demo }: { tipo: "ia" | "canal"; opcoes: string[]; atual: string | null; demo: boolean }) {
  const [ocupado, start] = useTransition();
  const mudar = (n: string | null) => start(async () => { const r = await simularConexao(tipo, n); if (!r.ok) toast.error(r.error); });
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {opcoes.map((o) => {
        const on = atual === o;
        return <li key={o}><button type="button" aria-pressed={on} disabled={!demo || ocupado} onClick={() => mudar(on ? null : o)} className={cn("flex h-14 w-full items-center justify-between gap-3 rounded-xl border px-4 text-left text-sm transition-[transform,background-color,border-color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] enabled:hover:-translate-y-0.5 enabled:active:scale-[.98] disabled:opacity-60", on ? "border-info bg-info/15" : "border-border/60 bg-card hover:border-border")}>{o}<span className={cn("flex items-center gap-1 text-xs", on ? "text-info-text" : "text-muted-foreground")}>{on ? <><Check className="h-3.5 w-3.5" />Conectado</> : demo ? "Simular" : "Em construção"}</span></button></li>;
      })}
      {atual && demo && <li className="sm:col-span-2"><Button type="button" variant="ghost" size="compact" disabled={ocupado} onClick={() => mudar(null)}>Desconectar</Button></li>}
    </ul>
  );
}
