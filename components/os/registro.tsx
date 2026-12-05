"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Anatomia de registro do OS (Fase 4 do plano "Lições do Accordee"): lead e
 * contrato abrem igual — perfil à esquerda (quem é, campos e ações rápidas),
 * abas à direita (Visão geral, Atividade, Faturas…) e setas para o anterior
 * e o próximo da lista de onde o registro foi aberto.
 */

type Destino = { href: string } | { onClick: () => void };

function irPara(destino: Destino | null, router: ReturnType<typeof useRouter>) {
  if (!destino) return;
  if ("href" in destino) router.push(destino.href);
  else destino.onClick();
}

/** "‹ 3 de 12 ›" — setas com atalho [ e ] fora de campos de texto. */
export function RegistroNav({
  anterior,
  proximo,
  posicao,
  total,
  nome,
  className,
}: {
  anterior: Destino | null;
  proximo: Destino | null;
  posicao: number;
  total: number;
  /** Do que é a lista, no singular ("lead", "contrato"): vira o rótulo das setas. */
  nome: string;
  className?: string;
}) {
  const router = useRouter();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest("input, textarea, select, [contenteditable='true']") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "[") irPara(anterior, router);
      if (e.key === "]") irPara(proximo, router);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [anterior, proximo, router]);

  if (total <= 1 || posicao === 0) return null;

  const seta = (destino: Destino | null, rotulo: string, icone: ReactNode) =>
    destino && "href" in destino ? (
      <Button variant="ghost" size="icon-sm" aria-label={rotulo} title={rotulo} render={<Link href={destino.href} />}>
        {icone}
      </Button>
    ) : (
      <Button variant="ghost" size="icon-sm" aria-label={rotulo} title={rotulo} disabled={!destino} onClick={() => destino && "onClick" in destino && destino.onClick()}>
        {icone}
      </Button>
    );

  return (
    <div className={cn("flex items-center gap-0.5 text-xs text-muted-foreground", className)}>
      {seta(anterior, `${nome.charAt(0).toUpperCase()}${nome.slice(1)} anterior ( [ )`, <ChevronLeft className="size-4" aria-hidden />)}
      <span className="px-1 font-mono tabular-nums" aria-label={`${posicao} de ${total}`}>
        {posicao} de {total}
      </span>
      {seta(proximo, `Próximo ${nome} ( ] )`, <ChevronRight className="size-4" aria-hidden />)}
    </div>
  );
}

/** Perfil à esquerda e conteúdo (abas) à direita; no celular, um embaixo do outro. */
export function RegistroLayout({ perfil, children, className }: { perfil: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid min-h-full md:grid-cols-[20rem_minmax(0,1fr)]", className)}>
      <aside className="min-w-0 space-y-6 border-b border-border/60 pb-8 md:border-b-0 md:border-r md:pb-10 md:pr-6">{perfil}</aside>
      <div className="min-w-0 space-y-6 pt-6 md:pl-8 md:pt-0">{children}</div>
    </div>
  );
}

/** Cabeçalho do perfil: identidade, linha de apoio e selos. */
export function PerfilCabecalho({ identidade, titulo, apoio, selos }: { identidade: ReactNode; titulo: string; apoio?: ReactNode; selos?: ReactNode }) {
  return (
    <div className="space-y-3">
      {identidade}
      <div className="min-w-0">
        <h2 className="font-sans text-xl font-semibold leading-tight tracking-tight">{titulo}</h2>
        {apoio && <div className="mt-1 text-sm text-muted-foreground">{apoio}</div>}
      </div>
      {selos && <div className="flex flex-wrap items-center gap-1.5">{selos}</div>}
    </div>
  );
}

/** Ações rápidas do perfil: botões pequenos, verbo no rótulo. */
export function AcoesRapidas({ children, label = "Ações rápidas" }: { children: ReactNode; label?: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {children}
    </div>
  );
}

/** Bloco de campos do perfil com título. */
export function PerfilSecao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">{titulo}</h3>
      <div className="space-y-0.5">{children}</div>
    </section>
  );
}
