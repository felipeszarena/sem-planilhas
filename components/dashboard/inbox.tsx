"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useAcoes } from "@/components/dashboard/fila";
import { EmptyState } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import type { Prospect } from "@/lib/prospeccao";

export type Aviso = { id: string; titulo: string; texto: string; href: string; acao: string };

export function InboxLista({ respostas, avisos }: { respostas: Prospect[]; avisos: Aviso[] }) {
  const { ocupado, lead, fazer } = useAcoes();
  if (!respostas.length && !avisos.length) return <EmptyState title="Nada esperando por você" hint="Respostas, propostas vistas e parcelas vencidas aparecem aqui." />;
  const linha = "flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/60 bg-card p-4";
  const m = { layout: true, initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, x: 40 }, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as const } };
  return (
    <ul className="space-y-2">
      <AnimatePresence mode="popLayout" initial={false}>
        {respostas.map((p) => <motion.li key={p.id} {...m} className={linha}><div className="min-w-0 flex-1 basis-64"><p className="text-sm font-medium">{p.contato ?? p.empresa} respondeu</p><p className="text-sm text-muted-foreground">{p.empresa}. A conversa começou porque a empresa {p.fato}.</p></div><div className="flex gap-2"><Button type="button" disabled={ocupado} onClick={() => lead(p)}>Virar lead</Button><Button type="button" variant="ghost" disabled={ocupado} onClick={() => fazer(p, "encerrar")}>Encerrar</Button></div></motion.li>)}
        {avisos.map((a) => <motion.li key={a.id} {...m} className={linha}><div className="min-w-0 flex-1 basis-64"><p className="text-sm font-medium">{a.titulo}</p><p className="text-sm text-muted-foreground">{a.texto}</p></div><Button variant="secondary" render={<Link href={a.href} />}>{a.acao}</Button></motion.li>)}
      </AnimatePresence>
    </ul>
  );
}
