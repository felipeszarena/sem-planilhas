"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  ExternalLink,
  FileSignature,
  Plus,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, Panel, SelectNative } from "@/components/dashboard/ui";
import {
  contractFromProposal,
  deleteProposal,
  saveProposal,
  sendProposal,
} from "@/app/dashboard/actions";
import { CONTRACT_TEMPLATES } from "@/lib/templates";
import {
  brl,
  formatDate,
  proposalAcceptedTotal,
  proposalExpired,
  proposalStatusClass,
  proposalStatusLabel,
  SCOPE_FLEX,
  scopeFlexClass,
  type Contract,
  type Lead,
  type Proposal,
  type ProposalResult,
  type ProposalScopeItem,
  type ScopeFlex,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export function ProposalEditor({
  proposal,
  leads,
  contract,
  publicUrl,
  now,
}: {
  proposal: Proposal;
  leads: Lead[];
  contract: Contract | null;
  publicUrl: string;
  now: number;
}) {
  const locked = proposal.status === "accepted";
  const [title, setTitle] = useState(proposal.title);
  const [leadId, setLeadId] = useState(proposal.lead_id ?? "");
  const [style, setStyle] = useState(proposal.style);
  const [intro, setIntro] = useState(proposal.intro ?? "");
  const [results, setResults] = useState<ProposalResult[]>(proposal.results);
  const [scope, setScope] = useState<ProposalScopeItem[]>(proposal.scope);
  const [validUntil, setValidUntil] = useState(proposal.valid_until ?? "");
  const [notes, setNotes] = useState(proposal.notes ?? "");
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const total = scope.reduce((s, i) => s + (Number.isFinite(i.price) ? i.price : 0), 0);
  const expired = proposalExpired(proposal, now);
  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setDirty(true);
  };

  const draft = () => ({
    title,
    lead_id: leadId || null,
    style,
    intro,
    results,
    scope,
    valid_until: validUntil || null,
    notes,
  });

  function save(then?: () => Promise<void>) {
    startTransition(async () => {
      const res = await saveProposal(proposal.id, draft());
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao salvar");
        return;
      }
      setDirty(false);
      if (then) await then();
      else toast.success("Proposta salva");
    });
  }

  function send() {
    save(async () => {
      const res = await sendProposal(proposal.id);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao enviar");
        return;
      }
      await navigator.clipboard?.writeText(res.url ?? publicUrl).catch(() => {});
      toast.success(res.emailed ? "Proposta enviada por e-mail" : "Link copiado", {
        description: res.emailed
          ? "O cliente recebeu o link. Você vê aqui quando ele abrir."
          : "Resend não configurado (ou lead sem e-mail): cole o link no WhatsApp ou e-mail.",
      });
    });
  }

  const setItem = (i: number, patch: Partial<ProposalScopeItem>) =>
    touch(setScope)(scope.map((item, j) => (j === i ? { ...item, ...patch } : item)));
  const moveItem = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= scope.length) return;
    const next = [...scope];
    [next[i], next[j]] = [next[j], next[i]];
    touch(setScope)(next);
  };

  return (
    <div className="mx-auto max-w-5xl">
      {/* Cabeçalho de estado */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/dashboard/proposals" className="text-xs text-muted-foreground hover:text-foreground">
          ← Propostas
        </Link>
        <Badge variant="outline" className={cn("font-mono text-[9px]", proposalStatusClass(proposal.status, expired))}>
          {(expired ? "Expirada" : proposalStatusLabel(proposal.status)).toUpperCase()}
        </Badge>
        {proposal.view_count > 0 && (
          <span className="font-mono text-[11px] text-muted-foreground">
            vista {proposal.view_count}× · última em {formatDate(proposal.viewed_at)}
          </span>
        )}
        {dirty && <span className="text-[11px] text-warning-text">Alterações não salvas</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="ghost"
            leadingIcon={ExternalLink}
            render={<a href={`${publicUrl}?preview=1`} target="_blank" rel="noreferrer" />}
          >
            Pré-visualizar
          </Button>
          {proposal.status !== "draft" && (
            <Button
              size="sm"
              variant="outline"
              leadingIcon={Copy}
              onClick={() =>
                navigator.clipboard.writeText(publicUrl).then(() => toast.success("Link copiado"))
              }
            >
              Copiar link
            </Button>
          )}
          {!locked && (
            <>
              <Button size="sm" variant="outline" leadingIcon={Save} loading={pending} onClick={() => save()}>
                Salvar
              </Button>
              <Button size="sm" leadingIcon={Send} disabled={pending} onClick={send}>
                {proposal.status === "draft" ? "Enviar ao cliente" : "Reenviar"}
              </Button>
            </>
          )}
        </div>
      </div>

      {locked && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-success/30 bg-success/10 p-4">
          <div>
            <p className="text-sm font-medium text-success-text">
              Aceita por {proposal.signer_name} em {formatDate(proposal.accepted_at)}
            </p>
            <p className="text-xs text-muted-foreground">
              {brl.format(proposalAcceptedTotal(proposal))}
              {proposal.removed.length > 0 &&
                ` · sem ${proposal.removed.length} ${proposal.removed.length === 1 ? "item removível" : "itens removíveis"}`}
            </p>
          </div>
          {contract ? (
            <Button size="sm" leadingIcon={FileSignature} render={<Link href={`/dashboard/contracts/${contract.id}`} />}>
              Abrir contrato
            </Button>
          ) : (
            <form
              action={(form) => contractFromProposal(proposal.id, String(form.get("template")))}
              className="flex items-center gap-2"
            >
              <SelectNative name="template" aria-label="Modelo de contrato" className="h-7 w-44 text-xs">
                {CONTRACT_TEMPLATES.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </SelectNative>
              <Button type="submit" size="sm" leadingIcon={FileSignature}>
                Gerar contrato
              </Button>
            </form>
          )}
        </div>
      )}

      <fieldset disabled={locked} className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-6">
          <Panel title="Capa">
            <div className="grid gap-4 p-4">
              <Field label="Título" htmlFor="pe-title">
                <Input id="pe-title" value={title} onChange={(e) => touch(setTitle)(e.target.value)} />
              </Field>
              <Field
                label="Abertura"
                htmlFor="pe-intro"
                hint="Fale da dor do cliente antes do escopo — é o que faz o preço fazer sentido."
              >
                <Textarea id="pe-intro" rows={3} value={intro} onChange={(e) => touch(setIntro)(e.target.value)} />
              </Field>
            </div>
          </Panel>

          <Panel
            title="Escopo & investimento"
            action={<span className="font-mono text-sm">{brl.format(total)}</span>}
          >
            <ul className="divide-y divide-border/60">
              {scope.map((item, i) => (
                <li key={i} className="grid gap-2 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={item.name}
                      onChange={(e) => setItem(i, { name: e.target.value })}
                      placeholder="Nome do item"
                      aria-label={`Item ${i + 1}`}
                      className="h-8 min-w-40 flex-1 text-sm"
                    />
                    <div className="relative w-32">
                      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-muted-foreground">
                        R$
                      </span>
                      <Input
                        value={Number.isFinite(item.price) ? String(item.price) : ""}
                        onChange={(e) => setItem(i, { price: Number(e.target.value.replace(/\D/g, "")) || 0 })}
                        inputMode="numeric"
                        aria-label={`Preço do item ${i + 1}`}
                        className="h-8 pl-8 font-mono text-sm"
                      />
                    </div>
                    <SelectNative
                      value={item.flex}
                      onChange={(e) => setItem(i, { flex: e.target.value as ScopeFlex })}
                      aria-label={`Flexibilidade do item ${i + 1}`}
                      className={cn("h-8 w-32 text-xs", scopeFlexClass(item.flex))}
                    >
                      {SCOPE_FLEX.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label}
                        </option>
                      ))}
                    </SelectNative>
                    <div className="flex">
                      <Button type="button" size="icon-sm" variant="ghost" aria-label="Subir item" onClick={() => moveItem(i, -1)}>
                        <ArrowUp />
                      </Button>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label="Descer item" onClick={() => moveItem(i, 1)}>
                        <ArrowDown />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Remover item"
                        onClick={() => touch(setScope)(scope.filter((_, j) => j !== i))}
                      >
                        <X />
                      </Button>
                    </div>
                  </div>
                  <Input
                    value={item.description ?? ""}
                    onChange={(e) => setItem(i, { description: e.target.value })}
                    placeholder="Descrição curta (opcional)"
                    aria-label={`Descrição do item ${i + 1}`}
                    className="h-8 text-xs"
                  />
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-4 py-3">
              <Button
                type="button"
                size="sm"
                variant="outline"
                leadingIcon={Plus}
                onClick={() => touch(setScope)([...scope, { name: "", price: 0, flex: "fixo" }])}
              >
                Adicionar item
              </Button>
              <p className="text-[11px] text-muted-foreground">
                Removíveis podem ser tirados pelo cliente no aceite; o total recalcula sozinho.
              </p>
            </div>
          </Panel>

          <Panel title="O que esperar (opcional)">
            <ul className="divide-y divide-border/60">
              {results.map((res, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2 px-4 py-3">
                  <Input
                    value={res.value}
                    onChange={(e) => touch(setResults)(results.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                    placeholder="6 sem."
                    aria-label={`Destaque do resultado ${i + 1}`}
                    className="h-8 w-28 font-mono text-sm"
                  />
                  <Input
                    value={res.label}
                    onChange={(e) => touch(setResults)(results.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                    placeholder="Do kickoff à entrega"
                    aria-label={`Descrição do resultado ${i + 1}`}
                    className="h-8 min-w-40 flex-1 text-sm"
                  />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Remover resultado"
                    onClick={() => touch(setResults)(results.filter((_, j) => j !== i))}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="border-t border-border/60 px-4 py-3">
              <Button
                type="button"
                size="sm"
                variant="outline"
                leadingIcon={Plus}
                onClick={() => touch(setResults)([...results, { value: "", label: "" }])}
              >
                Adicionar destaque
              </Button>
            </div>
          </Panel>

          <Panel title="Nota final">
            <div className="p-4">
              <Textarea
                rows={3}
                value={notes}
                onChange={(e) => touch(setNotes)(e.target.value)}
                placeholder="Condições de pagamento, próximos passos…"
                aria-label="Nota final"
              />
            </div>
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Detalhes">
            <div className="space-y-4 p-4">
              <Field label="Cliente" htmlFor="pe-lead">
                <SelectNative id="pe-lead" value={leadId} onChange={(e) => touch(setLeadId)(e.target.value)}>
                  <option value="">Sem cliente</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                      {l.company ? ` — ${l.company}` : ""}
                    </option>
                  ))}
                </SelectNative>
              </Field>
              <Field label="Válida até" htmlFor="pe-valid">
                <Input id="pe-valid" type="date" value={validUntil} onChange={(e) => touch(setValidUntil)(e.target.value)} />
              </Field>
              <Field label="Estilo da página" hint="Criativa anima a página; formal é sóbria (consultoria, planos).">
                <div className="flex gap-1.5">
                  {(["criativa", "formal"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => touch(setStyle)(s)}
                      aria-pressed={style === s}
                      className={cn(
                        "h-8 flex-1 rounded-lg border text-xs capitalize transition-colors",
                        style === s ? "border-foreground bg-foreground text-background" : "border-border/60 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          </Panel>

          <Panel title="Resumo">
            <dl className="space-y-2 p-4 text-sm">
              {SCOPE_FLEX.map((f) => {
                const sum = scope.filter((s) => s.flex === f.key).reduce((a, s) => a + s.price, 0);
                return (
                  <div key={f.key} className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{f.label}</dt>
                    <dd className="font-mono">{brl.format(sum)}</dd>
                  </div>
                );
              })}
              <div className="flex justify-between gap-2 border-t border-border/60 pt-2 font-medium">
                <dt>Total</dt>
                <dd className="font-mono">{brl.format(total)}</dd>
              </div>
            </dl>
          </Panel>

          {!locked && (
            <div className="flex justify-end">
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-danger-text">Excluir proposta?</span>
                  <Button type="button" size="sm" variant="destructive" onClick={() => startTransition(() => deleteProposal(proposal.id).then(() => {}))}>
                    Confirmar
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                    Cancelar
                  </Button>
                </div>
              ) : (
                <Button type="button" size="sm" variant="ghost" leadingIcon={Trash2} onClick={() => setConfirmDelete(true)}>
                  Excluir proposta
                </Button>
              )}
            </div>
          )}
        </aside>
      </fieldset>
    </div>
  );
}
