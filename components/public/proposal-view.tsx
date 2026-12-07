"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Check, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Reveal, RevealItem, RevealStagger } from "@/components/motion/reveal";
import { TextReveal } from "@/components/motion/text-reveal";
import { PoweredBy, StudioMark, studioStyle } from "@/components/public/studio-chrome";
import {
  brl,
  formatDate,
  SCOPE_FLEX,
  scopeFlexClass,
  type Proposal,
  type StudioSettings,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Tons da barra de proporção — neutros, do mais claro ao mais escuro. */
const BAR_TONES = [
  "bg-foreground/90",
  "bg-foreground/70",
  "bg-foreground/50",
  "bg-foreground/35",
  "bg-foreground/25",
  "bg-foreground/15",
];

/**
 * Página pública da proposta — portada do sistema de origem:
 * custo real item a item, barra de proporção com hover sincronizado,
 * aceite sem os itens removíveis. A marca exibida é a do estúdio.
 */
export function ProposalView({
  proposal,
  studio,
  expired,
  preview,
}: {
  proposal: Proposal;
  studio: StudioSettings;
  expired: boolean;
  preview: boolean;
}) {
  const creative = proposal.style === "criativa";
  const accepted = proposal.status === "accepted";
  const [hovered, setHovered] = useState<number | null>(null);
  const [removedDraft, setRemovedDraft] = useState<number[]>([]);
  const [state, setState] = useState<"idle" | "sending" | "done">(accepted ? "done" : "idle");

  const removed = useMemo(
    () => new Set(accepted ? proposal.removed : removedDraft),
    [accepted, proposal.removed, removedDraft]
  );
  const canNegotiate = !accepted && !expired && proposal.status === "sent";
  const toggleRemoved = (i: number) =>
    setRemovedDraft((r) => (r.includes(i) ? r.filter((j) => j !== i) : [...r, i]));

  const total = proposal.scope.reduce((s, item) => s + item.price, 0);
  const acceptedTotal = proposal.scope.reduce((s, item, i) => (removed.has(i) ? s : s + item.price), 0);
  const removedSum = total - acceptedTotal;
  const paid = proposal.scope
    .map((item, idx) => ({ item, idx }))
    .filter(({ item, idx }) => item.price > 0 && !removed.has(idx));

  async function accept(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setState("sending");
    try {
      const res = await fetch("/api/public/proposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: proposal.token,
          name: data.name,
          email: data.email,
          agreed: data.agreed === "on",
          removed: removedDraft,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("done");
      toast.success("Proposta aceita");
    } catch {
      setState("idle");
      toast.error("Não foi possível aceitar", { description: `Tente de novo ou fale com ${studio.email || "o estúdio"}.` });
    }
  }

  return (
    <div className="relative min-h-dvh bg-background" style={studioStyle(studio)}>
      {preview && (
        <div className="sticky top-0 z-40 border-b border-info/40 bg-info/15 px-4 py-2 text-center text-xs text-info-text backdrop-blur">
          Pré-visualização — visitas nesta aba não contam como visualização do cliente.
        </div>
      )}
      <div className="mx-auto max-w-3xl px-6 py-16 md:py-24">
        <header>
          <Reveal y={12}>
            <div className="flex items-center justify-between gap-4">
              <StudioMark studio={studio} label="Proposta" />
              <Badge
                variant="outline"
                className={cn(
                  "font-mono text-[10px]",
                  accepted && "border-success/40 bg-success/10 text-success-text",
                  expired && "border-danger/40 bg-danger/10 text-danger-text"
                )}
              >
                {accepted ? "ACEITA" : expired ? "EXPIRADA" : proposal.status === "draft" ? "RASCUNHO" : "AGUARDANDO ACEITE"}
              </Badge>
            </div>
          </Reveal>
          {creative ? (
            <TextReveal
              as="h1"
              text={proposal.title}
              className="mt-8 font-display text-[clamp(1.875rem,4.5vw,3.25rem)] leading-[1.05] tracking-tight"
              delay={0.15}
            />
          ) : (
            <h1 className="mt-8 font-display text-3xl tracking-tight md:text-4xl">{proposal.title}</h1>
          )}
          <Reveal delay={creative ? 0.4 : 0.1}>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm text-muted-foreground">{brl.format(acceptedTotal)}</span>
              <span className="label-micro">
                Emitida em {formatDate(proposal.sent_at ?? proposal.created_at)}
                {proposal.valid_until && ` · válida até ${formatDate(proposal.valid_until)}`}
              </span>
            </div>
            {proposal.intro && (
              <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground">{proposal.intro}</p>
            )}
          </Reveal>
        </header>

        {proposal.results.length > 0 && (
          <section className="mt-14">
            <Reveal y={10}>
              <p className="label-micro mb-5">O que esperar</p>
            </Reveal>
            <RevealStagger>
              <div className="grid gap-3 sm:grid-cols-2">
                {proposal.results.map((result) => (
                  <RevealItem key={result.label} y={16}>
                    <div className="group rounded-lg border border-border/60 bg-card/40 p-5 transition-colors hover:border-[color:var(--studio)]">
                      <p className="font-mono text-2xl tracking-tight">{result.value}</p>
                      <p className="mt-1 text-sm font-medium">{result.label}</p>
                      {result.detail && (
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{result.detail}</p>
                      )}
                    </div>
                  </RevealItem>
                ))}
              </div>
            </RevealStagger>
          </section>
        )}

        <section className="mt-14">
          <Reveal y={10}>
            <p className="label-micro mb-2">Escopo & investimento</p>
            <p className="mb-6 max-w-lg text-sm leading-relaxed text-muted-foreground">
              O custo real, aberto item a item — passe o mouse para ver o peso de cada parte. Itens negociáveis ou
              removíveis são pontos de ajuste do escopo.
            </p>
          </Reveal>

          {paid.length > 0 && acceptedTotal > 0 && (
            <Reveal delay={0.1}>
              <div className="mb-6 flex h-3 w-full gap-0.5 overflow-hidden rounded-full">
                {paid.map(({ item, idx }, i) => (
                  <motion.div
                    key={idx}
                    initial={{ scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, delay: 0.15 + i * 0.08, ease: EASE }}
                    onMouseEnter={() => setHovered(idx)}
                    onMouseLeave={() => setHovered(null)}
                    title={`${item.name} · ${brl.format(item.price)} (${Math.round((item.price / acceptedTotal) * 100)}%)`}
                    className={cn(
                      "origin-left rounded-full transition-colors duration-200",
                      hovered === idx ? "bg-[color:var(--studio)]" : BAR_TONES[i % BAR_TONES.length]
                    )}
                    style={{ width: `${(item.price / acceptedTotal) * 100}%` }}
                  />
                ))}
              </div>
            </Reveal>
          )}

          <div className="overflow-hidden rounded-lg border border-border/60">
            {proposal.scope.map((item, i) => {
              const isRemoved = removed.has(i);
              const flex = SCOPE_FLEX.find((f) => f.key === item.flex);
              return (
                <div key={i}>
                  {i > 0 && <Separator />}
                  <div
                    onMouseEnter={() => setHovered(i)}
                    onMouseLeave={() => setHovered(null)}
                    className={cn(
                      "flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 py-4 transition-all duration-200",
                      isRemoved ? "bg-card/20 opacity-55" : hovered === i ? "bg-secondary/40 md:pl-6" : "bg-card/40"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={cn("text-sm font-medium", isRemoved && "line-through decoration-border")}>
                          {item.name}
                        </p>
                        <Badge variant="outline" title={flex?.hint} className={cn("font-mono text-[9px]", scopeFlexClass(item.flex))}>
                          {flex?.label.toUpperCase()}
                        </Badge>
                        {isRemoved && (
                          <Badge variant="outline" className="border-warning/40 bg-warning/10 font-mono text-[9px] text-warning-text">
                            {accepted ? "REMOVIDO NO ACEITE" : "FORA DO ACEITE"}
                          </Badge>
                        )}
                      </div>
                      {item.description && !isRemoved && (
                        <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                      )}
                      {canNegotiate && item.flex === "removivel" && (
                        <button
                          type="button"
                          onClick={() => toggleRemoved(i)}
                          className="mt-2 inline-flex min-h-9 items-center gap-1 font-mono text-[10px] tracking-wider text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
                        >
                          {isRemoved ? (
                            <>
                              <RotateCcw className="h-3 w-3" />
                              VOLTAR AO ESCOPO
                            </>
                          ) : (
                            <>
                              <X className="h-3 w-3" />
                              ACEITAR SEM ESTE ITEM
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={cn("font-mono text-sm", isRemoved && "line-through decoration-border")}>
                        {item.price > 0 ? brl.format(item.price) : "Incluído"}
                      </p>
                      {acceptedTotal > 0 && item.price > 0 && !isRemoved && (
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {Math.round((item.price / acceptedTotal) * 100)}% do total
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-2 bg-background/60 px-5 py-4">
              <p className="text-sm font-medium">Investimento total</p>
              <div className="text-right">
                <p className="font-mono text-lg tracking-tight">{brl.format(acceptedTotal)}</p>
                {removed.size > 0 && removedSum > 0 && (
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {removed.size} {removed.size === 1 ? "item removido" : "itens removidos"} · −{brl.format(removedSum)}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5">
            {SCOPE_FLEX.map((f) => (
              <p key={f.key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Badge variant="outline" className={cn("font-mono text-[9px]", scopeFlexClass(f.key))}>
                  {f.label.toUpperCase()}
                </Badge>
                {f.hint}
              </p>
            ))}
          </div>
        </section>

        {proposal.notes && (
          <Reveal>
            <p className="mt-10 rounded-lg border border-border/60 bg-card/40 px-5 py-4 text-sm leading-relaxed text-muted-foreground">
              {proposal.notes}
            </p>
          </Reveal>
        )}

        <Separator className="my-12" />

        {state === "done" ? (
          <div className="rounded-lg border border-success/30 bg-success/10 p-8">
            <p className="flex items-center gap-2 font-medium text-success-text">
              <Check className="h-4 w-4" />
              Proposta aceita.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {accepted && proposal.signer_name
                ? `Aceita por ${proposal.signer_name} em ${formatDate(proposal.accepted_at)}. `
                : "Obrigado! "}
              {studio.studio_name} prepara o contrato e os próximos passos chegam por e-mail.
            </p>
          </div>
        ) : expired ? (
          <div className="rounded-lg border border-border/60 bg-card/40 p-8">
            <p className="font-medium">Proposta expirada.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              O prazo de validade passou — peça uma versão atualizada{studio.email ? `: ${studio.email}` : "."}
            </p>
          </div>
        ) : proposal.status !== "sent" ? (
          <div className="rounded-lg border border-dashed border-border/60 p-8 text-sm text-muted-foreground">
            Rascunho — o aceite fica disponível quando a proposta for enviada.
          </div>
        ) : (
          <>
            <Reveal>
              <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
                Ao aceitar, você confirma escopo e investimento desta proposta de {studio.legal_name || studio.studio_name}. Na
                sequência chega o contrato para assinatura.
                {removedDraft.length > 0 &&
                  ` Você está aceitando sem ${removedDraft.length} ${removedDraft.length === 1 ? "item removível" : "itens removíveis"} (total de ${brl.format(acceptedTotal)}).`}
              </p>
            </Reveal>
            <form onSubmit={accept} className="space-y-4 rounded-lg border border-border/60 bg-card p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs text-muted-foreground">
                  Seu nome
                  <Input name="name" required autoComplete="name" />
                </label>
                <label className="space-y-1.5 text-xs text-muted-foreground">
                  E-mail
                  <Input name="email" type="email" autoComplete="email" />
                </label>
              </div>
              <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
                <input type="checkbox" name="agreed" required className="mt-1" />
                Li e concordo com o escopo e o investimento desta proposta.
              </label>
              <Button
                type="submit"
                className="w-full hover:shadow-[0_0_0_1px_var(--studio)]"
                loading={state === "sending"}
                leadingIcon={Check}
              >
                Aceitar proposta · {brl.format(acceptedTotal)}
              </Button>
            </form>
          </>
        )}

        <PoweredBy />
      </div>
    </div>
  );
}
