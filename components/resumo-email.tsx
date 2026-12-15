"use client";
import { useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { mandarResumoAgora, salvarResumo } from "@/app/dashboard/rotinas/actions";
import { Button } from "@/components/ui/button";
import type { ResumoConfig } from "@/lib/resumo";

const HORAS = Array.from({ length: 24 }, (_, h) => h);

/** Liga o resumo diário por e-mail (Resend) e escolhe a hora. */
export function ResumoEmail({ inicial, destino, emailOk, demo }: { inicial: ResumoConfig; destino: string | null; emailOk: boolean; demo: boolean }) {
  const [cfg, setCfg] = useState(inicial);
  const [ocupado, start] = useTransition();
  const fazer = (f: () => Promise<{ ok: boolean; error?: string; info?: string }>) => start(async () => { const r = await f(); if (r.ok) toast.success(r.info ?? "Salvo"); else toast.error(r.error); });
  return (
    <section className="space-y-4" aria-labelledby="resumo-titulo">
      <div>
        <h2 id="resumo-titulo" className="text-base font-medium">Resumo por e-mail</h2>
        <p className="mt-1 text-sm text-muted-foreground">Todo dia, um e-mail com como foi o dia anterior: pesquisadas, abordadas, respostas, propostas, contratos e o que entrou no caixa, e quantas esperam hoje.</p>
      </div>
      <div className="space-y-4 rounded-xl border border-border/60 bg-card p-4">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.ativo} onChange={(e) => setCfg({ ...cfg, ativo: e.target.checked })} className="size-4 accent-foreground" />Mandar o resumo todo dia</label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">a partir das
            <select aria-label="Hora do resumo" value={cfg.hora} onChange={(e) => setCfg({ ...cfg, hora: Number(e.target.value) })} className="h-9 rounded-lg border border-border/60 bg-background px-2 text-sm text-foreground">
              {HORAS.map((h) => <option key={h} value={h}>{h}h</option>)}
            </select>
          </label>
        </div>
        <p className="text-xs text-muted-foreground">{destino ? <>Vai para <b className="font-medium text-foreground">{destino}</b> (o e-mail do estúdio, em Configurações).</> : "Preencha o e-mail do estúdio em Configurações para receber o resumo."}</p>
        {!emailOk && !demo && <p className="text-xs text-warning-text" role="status">O envio de e-mail não está ligado. Configure RESEND_API_KEY e EMAIL_FROM no servidor.</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => fazer(() => salvarResumo(cfg))} disabled={ocupado}>Salvar resumo</Button>
          <Button type="button" variant="secondary" leadingIcon={Mail} onClick={() => fazer(mandarResumoAgora)} disabled={ocupado || (!emailOk && !demo)}>Mandar um agora</Button>
        </div>
      </div>
    </section>
  );
}
