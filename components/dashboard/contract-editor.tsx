"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Check,
  Copy,
  ExternalLink,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, Panel, SelectNative } from "@/components/dashboard/ui";
import {
  cancelContract,
  deleteContract,
  generateReceivables,
  resolveRevision,
  saveContract,
  sendContract,
} from "@/app/dashboard/actions";
import { sugerirParcelas } from "@/lib/parcelas";
import {
  brl,
  contractStatusClass,
  contractStatusLabel,
  formatDate,
  INSTALLMENT_PLANS,
  receivableStatusClass,
  receivableStatusLabel,
  type Contract,
  type ContractClause,
  type ContractRevision,
  type Lead,
  type Receivable,
  type StudioSettings,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const ordinal = (n: number) => `${n}ª`;

export function ContractEditor({
  contract,
  leads,
  receivables,
  studio,
  revisions,
  hash,
  publicUrl,
  now,
}: {
  contract: Contract;
  leads: Lead[];
  receivables: Receivable[];
  studio: StudioSettings;
  revisions: ContractRevision[];
  /** ok: o conteúdo atual ainda é o assinado (null = sem hash). */
  hash: { short: string; full: string; ok: boolean | null } | null;
  publicUrl: string;
  now: number;
}) {
  const locked = contract.status === "signed" || contract.status === "cancelled";
  const [title, setTitle] = useState(contract.title);
  const [value, setValue] = useState(contract.value != null ? String(contract.value) : "");
  const [leadId, setLeadId] = useState(contract.lead_id ?? "");
  const [clauses, setClauses] = useState<ContractClause[]>(contract.clauses);
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Parcelas da cláusula de pagamento salva (o servidor usa a mesma regra).
  const sugestao = sugerirParcelas(contract.clauses);
  const temSugestao = sugestao.origem !== "padrao";
  const [plan, setPlan] = useState(temSugestao ? "clausula" : "40-30-30");
  const openRevisions = revisions.filter((r) => r.status === "aberta");
  const [firstDue, setFirstDue] = useState(() => new Date(now).toISOString().slice(0, 10));
  const [pending, startTransition] = useTransition();

  const mark = () => setDirty(true);
  const setClause = (i: number, patch: Partial<ContractClause>) => {
    setClauses(clauses.map((c, j) => (j === i ? { ...c, ...patch } : c)));
    mark();
  };
  const moveClause = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= clauses.length) return;
    const next = [...clauses];
    [next[i], next[j]] = [next[j], next[i]];
    setClauses(next);
    mark();
  };

  function save(then?: () => Promise<void>) {
    startTransition(async () => {
      const res = await saveContract(contract.id, { title, value, clauses, lead_id: leadId || null });
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao salvar");
        return;
      }
      setDirty(false);
      if (then) await then();
      else toast.success("Contrato salvo");
    });
  }

  function send() {
    save(async () => {
      const res = await sendContract(contract.id);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao enviar");
        return;
      }
      await navigator.clipboard?.writeText(res.url ?? publicUrl).catch(() => {});
      toast.success(res.emailed ? "Contrato enviado por e-mail" : "Link de assinatura copiado", {
        description: res.emailed ? undefined : "Resend não configurado (ou lead sem e-mail): envie o link pelo seu canal.",
      });
    });
  }

  const lead = leads.find((l) => l.id === contract.lead_id);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/dashboard/contracts" className="text-xs text-muted-foreground hover:text-foreground">
          ← Contratos
        </Link>
        <Badge variant="outline" className={cn("font-mono text-[9px]", contractStatusClass(contract.status))}>
          {contractStatusLabel(contract.status).toUpperCase()}
        </Badge>
        {contract.proposal_id && (
          <Link href={`/dashboard/proposals/${contract.proposal_id}`} className="text-[11px] text-muted-foreground hover:text-foreground">
            Gerado da proposta aceita
          </Link>
        )}
        {dirty && <span className="text-[11px] text-warning-text">Alterações não salvas</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="ghost"
            leadingIcon={ExternalLink}
            render={<a href={`${publicUrl}?preview=1`} target="_blank" rel="noreferrer" />}
          >
            {contract.status === "signed" ? "Ver via assinada" : "Pré-visualizar"}
          </Button>
          {contract.status === "sent" && (
            <Button
              size="sm"
              variant="outline"
              leadingIcon={Copy}
              onClick={() => navigator.clipboard.writeText(publicUrl).then(() => toast.success("Link copiado"))}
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
                {contract.status === "draft" ? "Enviar para assinatura" : "Reenviar"}
              </Button>
            </>
          )}
        </div>
      </div>

      {contract.status === "signed" && (
        <div className="mb-6 rounded-lg border border-success/30 bg-success/10 p-4">
          <p className="text-sm font-medium text-success-text">
            Assinado por {contract.signer_name} em {formatDate(contract.signed_at)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {contract.signer_doc_type} {contract.signer_doc} · {contract.signer_address}
          </p>
          {hash && (
            <p className="mt-2 font-mono text-[11px] text-muted-foreground" title={hash.full}>
              Código de verificação: {hash.short}
            </p>
          )}
          {hash?.ok === false && (
            <p className="mt-2 text-xs text-danger-text">
              O texto, o valor ou os dados da contratada mudaram depois da assinatura: o conteúdo atual não é o que foi assinado.
            </p>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <fieldset disabled={locked} className="min-w-0 space-y-6">
          <Panel title="Contrato">
            <div className="grid gap-4 p-4 sm:grid-cols-[1fr_160px]">
              <Field label="Título" htmlFor="ce-title">
                <Input id="ce-title" value={title} onChange={(e) => (setTitle(e.target.value), mark())} />
              </Field>
              <Field label="Valor total (R$)" htmlFor="ce-value">
                <Input
                  id="ce-value"
                  value={value}
                  inputMode="numeric"
                  onChange={(e) => (setValue(e.target.value.replace(/[^\d]/g, "")), mark())}
                  className="font-mono"
                />
              </Field>
              <Field label="Contratante" htmlFor="ce-lead" className="sm:col-span-2">
                <SelectNative id="ce-lead" value={leadId} onChange={(e) => (setLeadId(e.target.value), mark())}>
                  <option value="">Sem cliente</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                      {l.company ? ` — ${l.company}` : ""}
                    </option>
                  ))}
                </SelectNative>
              </Field>
            </div>
          </Panel>

          <Panel title={`Cláusulas · ${clauses.length}`}>
            <ol className="divide-y divide-border/60">
              {clauses.map((c, i) => (
                <li key={i} className="space-y-2 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="label-micro w-8 shrink-0" title={`Cláusula ${ordinal(i + 1)}`}>{ordinal(i + 1)}</span>
                    {openRevisions.some((r) => r.clause_index === i) && (
                      <Badge variant="outline" className="border-warning/40 bg-warning/10 font-mono text-[9px] text-warning-text">
                        REVISÃO
                      </Badge>
                    )}
                    <Input
                      value={c.title}
                      onChange={(e) => setClause(i, { title: e.target.value })}
                      aria-label={`Título da cláusula ${i + 1}`}
                      className="h-8 flex-1 text-sm font-medium"
                    />
                    <div className="flex">
                      <Button type="button" size="icon-sm" variant="ghost" aria-label="Subir cláusula" onClick={() => moveClause(i, -1)}>
                        <ArrowUp />
                      </Button>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label="Descer cláusula" onClick={() => moveClause(i, 1)}>
                        <ArrowDown />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Remover cláusula"
                        onClick={() => (setClauses(clauses.filter((_, j) => j !== i)), mark())}
                      >
                        <X />
                      </Button>
                    </div>
                  </div>
                  <Textarea
                    value={c.body}
                    onChange={(e) => setClause(i, { body: e.target.value })}
                    aria-label={`Texto da cláusula ${i + 1}`}
                    rows={3}
                    className="text-sm leading-relaxed"
                  />
                </li>
              ))}
            </ol>
            <div className="border-t border-border/60 px-4 py-3">
              <Button
                type="button"
                size="sm"
                variant="outline"
                leadingIcon={Plus}
                onClick={() => (setClauses([...clauses, { title: "", body: "" }]), mark())}
              >
                Adicionar cláusula
              </Button>
            </div>
          </Panel>
        </fieldset>

        <aside className="space-y-4">
          {revisions.length > 0 && (
            <Panel title={`Pedidos de revisão · ${openRevisions.length} em aberto`}>
              <ul className="divide-y divide-border/60">
                {revisions.map((rev) => (
                  <li key={rev.id} className="space-y-1.5 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="label-micro">
                        Cláusula {ordinal(rev.clause_index + 1)}
                        {rev.clause_title && ` · ${rev.clause_title}`}
                      </p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-mono text-[9px]",
                          rev.status === "aberta" ? "border-warning/40 bg-warning/10 text-warning-text" : "border-success/40 bg-success/10 text-success-text"
                        )}
                      >
                        {rev.status === "aberta" ? "ABERTA" : "RESOLVIDA"}
                      </Badge>
                    </div>
                    <p className="text-sm">“{rev.request}”</p>
                    <p className="text-[11px] text-muted-foreground">
                      {rev.requester} · {formatDate(rev.created_at)}
                      {rev.resolved_at && ` · resolvida em ${formatDate(rev.resolved_at)}`}
                    </p>
                    <Button
                      size="sm"
                      variant={rev.status === "aberta" ? "outline" : "ghost"}
                      leadingIcon={rev.status === "aberta" ? Check : RotateCcw}
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await resolveRevision(rev.id, rev.status === "aberta");
                          if (!res.ok) toast.error(res.error ?? "Erro");
                          else if (rev.status === "aberta")
                            toast.success("Revisão resolvida", {
                              description: res.emailed ? "Avisamos o cliente por e-mail." : "Avise o cliente que a cláusula foi revisada.",
                            });
                        })
                      }
                    >
                      {rev.status === "aberta" ? "Marcar como resolvida" : "Reabrir"}
                    </Button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel title="Partes">
            <dl className="space-y-3 p-4 text-xs">
              <div>
                <dt className="label-micro mb-1">Contratada</dt>
                <dd className="text-sm">{studio.legal_name || studio.studio_name}</dd>
                <dd className="text-muted-foreground">{[studio.tax_id, studio.address].filter(Boolean).join(" · ") || "Complete em Configurações"}</dd>
              </div>
              <div>
                <dt className="label-micro mb-1">Contratante</dt>
                <dd className="text-sm">{lead ? (lead.company ?? lead.name) : "—"}</dd>
                <dd className="text-muted-foreground">Documento e endereço são informados na assinatura.</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Recebimentos">
            {receivables.length > 0 ? (
              <ul className="divide-y divide-border/60">
                {receivables.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="font-mono text-sm">{brl.format(r.amount)}</p>
                      <p className="text-[11px] text-muted-foreground">vence {formatDate(r.due_date)}</p>
                    </div>
                    <Badge variant="outline" className={cn("font-mono text-[9px]", receivableStatusClass(r, now))}>
                      {receivableStatusLabel(r, now).toUpperCase()}
                    </Badge>
                  </li>
                ))}
                <li className="px-4 py-2.5">
                  <Link href="/dashboard/receivables" className="text-xs text-muted-foreground hover:text-foreground">
                    Gerenciar em Recebimentos →
                  </Link>
                </li>
              </ul>
            ) : contract.value ? (
              <div className="space-y-3 p-4">
                <Field label="Parcelamento" htmlFor="ce-plan">
                  <SelectNative id="ce-plan" value={plan} onChange={(e) => setPlan(e.target.value)}>
                    {temSugestao && (
                      <option value="clausula">
                        Pela cláusula · {sugestao.parcelas.map((p) => `${p.percentual}%`).join(" / ")}
                      </option>
                    )}
                    {INSTALLMENT_PLANS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </SelectNative>
                </Field>
                <Field label="1º vencimento" htmlFor="ce-due">
                  <Input id="ce-due" type="date" value={firstDue} onChange={(e) => setFirstDue(e.target.value)} />
                </Field>
                <Button
                  size="sm"
                  className="w-full"
                  leadingIcon={Wallet}
                  loading={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await generateReceivables(contract.id, plan, firstDue);
                      if (res.ok) toast.success("Parcelas geradas");
                      else toast.error(res.error ?? "Erro");
                    })
                  }
                >
                  Gerar parcelas de {brl.format(contract.value)}
                </Button>
              </div>
            ) : (
              <p className="p-4 text-xs text-muted-foreground">Defina e salve o valor do contrato para gerar as parcelas.</p>
            )}
          </Panel>

          <div className="flex flex-col items-end gap-2">
            {contract.status === "sent" && (
              <Button
                size="sm"
                variant="ghost"
                leadingIcon={Ban}
                onClick={() => startTransition(async () => void (await cancelContract(contract.id)))}
              >
                Cancelar contrato
              </Button>
            )}
            {contract.status !== "signed" &&
              (confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-danger-text">Excluir contrato?</span>
                  <Button size="sm" variant="destructive" onClick={() => startTransition(() => deleteContract(contract.id).then(() => {}))}>
                    Confirmar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                    Cancelar
                  </Button>
                </div>
              ) : (
                <Button size="sm" variant="ghost" leadingIcon={Trash2} onClick={() => setConfirmDelete(true)}>
                  Excluir
                </Button>
              ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
