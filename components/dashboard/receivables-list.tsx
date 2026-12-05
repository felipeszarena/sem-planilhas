"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Copy, Link2, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { EmptyState, Field, Panel, SelectNative } from "@/components/dashboard/ui";
import {
  addReceivable,
  deleteReceivable,
  setReceivablePaid,
  updateReceivable,
} from "@/app/dashboard/actions";
import {
  brl,
  formatDate,
  receivableOverdue,
  receivableStatusClass,
  receivableStatusLabel,
  type Lead,
  type Receivable,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type Filter = "abertos" | "vencidos" | "pagos" | "todos";

export function ReceivablesList({
  receivables,
  leads,
  now,
}: {
  receivables: Receivable[];
  leads: Lead[];
  now: number;
}) {
  const [filter, setFilter] = useState<Filter>("abertos");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Receivable | null>(null);
  const [pending, startTransition] = useTransition();

  const leadName = (id: string | null) => {
    const l = leads.find((x) => x.id === id);
    return l ? (l.company ?? l.name) : "Avulso";
  };
  const visible = receivables.filter((r) => {
    if (filter === "abertos") return r.status === "pendente";
    if (filter === "vencidos") return receivableOverdue(r, now);
    if (filter === "pagos") return r.status === "pago";
    return true;
  });
  const counts: Record<Filter, number> = {
    abertos: receivables.filter((r) => r.status === "pendente").length,
    vencidos: receivables.filter((r) => receivableOverdue(r, now)).length,
    pagos: receivables.filter((r) => r.status === "pago").length,
    todos: receivables.length,
  };

  const togglePaid = (r: Receivable) =>
    startTransition(async () => {
      const res = await setReceivablePaid(r.id, r.status !== "pago");
      if (res.ok) toast.success(r.status === "pago" ? "Marcado como a receber" : "Pagamento registrado");
    });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(["abertos", "vencidos", "pagos", "todos"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cn(
              "h-8 rounded-full border px-3 text-xs capitalize transition-colors",
              filter === f
                ? "border-foreground bg-foreground text-background"
                : "border-border/60 text-muted-foreground hover:text-foreground"
            )}
          >
            {f} <span className="font-mono opacity-70">{counts[f]}</span>
          </button>
        ))}
        <Button size="sm" className="ml-auto" leadingIcon={Plus} onClick={() => setAdding(true)}>
          Cobrança avulsa
        </Button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Nada por aqui"
          hint="Parcelas nascem de um contrato assinado (botão “Gerar parcelas”) ou como cobrança avulsa."
        />
      ) : (
        <Panel>
          <ul className="divide-y divide-border/60">
            {visible.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.contract_id ? (
                      <Link href={`/dashboard/contracts/${r.contract_id}`} className="hover:text-foreground">
                        {leadName(r.lead_id)}
                      </Link>
                    ) : (
                      leadName(r.lead_id)
                    )}{" "}
                    · vence {formatDate(r.due_date)}
                    {r.paid_at && ` · pago em ${formatDate(r.paid_at)}`}
                    {r.status === "pendente" && r.reminded_at && ` · lembrete enviado em ${formatDate(r.reminded_at)}`}
                  </p>
                </div>
                <span className="font-mono text-sm">{brl.format(r.amount)}</span>
                <Badge variant="outline" className={cn("w-24 justify-center font-mono text-[9px]", receivableStatusClass(r, now))}>
                  {receivableStatusLabel(r, now).toUpperCase()}
                </Badge>
                <div className="flex items-center gap-1">
                  {r.payment_url && r.status === "pendente" && (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Copiar Pix / link de pagamento"
                      title="Copiar Pix / link de pagamento"
                      onClick={() => navigator.clipboard.writeText(r.payment_url!).then(() => toast.success("Copiado"))}
                    >
                      <Copy />
                    </Button>
                  )}
                  <Button size="icon-sm" variant="ghost" aria-label="Editar vencimento e link" title="Vencimento e link de pagamento" onClick={() => setEditing(r)}>
                    <Link2 />
                  </Button>
                  <Button
                    size="sm"
                    variant={r.status === "pago" ? "ghost" : "outline"}
                    leadingIcon={r.status === "pago" ? RotateCcw : Check}
                    disabled={pending}
                    onClick={() => togglePaid(r)}
                  >
                    {r.status === "pago" ? "Desfazer" : "Recebido"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Sheet open={adding} onOpenChange={setAdding}>
        <SheetContent side="center">
          <SheetHeader>
            <SheetTitle>Cobrança avulsa</SheetTitle>
            <SheetDescription>Para valores fora de contrato — um extra, um sinal, uma licença.</SheetDescription>
          </SheetHeader>
          <form
            className="space-y-4 px-4 pb-4"
            action={(form) =>
              startTransition(async () => {
                const res = await addReceivable(form);
                if (res.ok) {
                  toast.success("Cobrança criada");
                  setAdding(false);
                } else toast.error(res.error ?? "Erro");
              })
            }
          >
            <Field label="Descrição" htmlFor="ra-desc">
              <Input id="ra-desc" name="description" required placeholder="Rodada extra de ajustes" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Valor (R$)" htmlFor="ra-amount">
                <Input id="ra-amount" name="amount" inputMode="numeric" required />
              </Field>
              <Field label="Vencimento" htmlFor="ra-due">
                <Input id="ra-due" name="due_date" type="date" required defaultValue={new Date(now).toISOString().slice(0, 10)} />
              </Field>
            </div>
            <Field label="Cliente" htmlFor="ra-lead">
              <SelectNative id="ra-lead" name="lead_id" defaultValue="">
                <option value="">Avulso</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                    {l.company ? ` — ${l.company}` : ""}
                  </option>
                ))}
              </SelectNative>
            </Field>
            <Field label="Pix copia-e-cola ou link de pagamento" htmlFor="ra-url">
              <Input id="ra-url" name="payment_url" placeholder="Opcional" />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" loading={pending}>
                Criar cobrança
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={Boolean(editing)} onOpenChange={(v) => !v && setEditing(null)}>
        <SheetContent side="center">
          {editing && (
            <>
              <SheetHeader>
                <SheetTitle>{editing.description}</SheetTitle>
                <SheetDescription>{brl.format(editing.amount)}</SheetDescription>
              </SheetHeader>
              <form
                key={editing.id}
                className="space-y-4 px-4 pb-4"
                action={(form) =>
                  startTransition(async () => {
                    const res = await updateReceivable(editing.id, {
                      due_date: String(form.get("due_date") ?? ""),
                      payment_url: String(form.get("payment_url") ?? ""),
                    });
                    if (res.ok) {
                      toast.success("Atualizado");
                      setEditing(null);
                    }
                  })
                }
              >
                <Field label="Vencimento" htmlFor="re-due">
                  <Input id="re-due" name="due_date" type="date" defaultValue={editing.due_date} />
                </Field>
                <Field label="Pix copia-e-cola ou link de pagamento" htmlFor="re-url" hint="Aparece com botão de copiar na lista.">
                  <Input id="re-url" name="payment_url" defaultValue={editing.payment_url ?? ""} />
                </Field>
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    leadingIcon={Trash2}
                    onClick={() =>
                      startTransition(async () => {
                        await deleteReceivable(editing.id);
                        toast.success("Cobrança excluída");
                        setEditing(null);
                      })
                    }
                  >
                    Excluir
                  </Button>
                  <Button type="submit" size="sm" loading={pending}>
                    Salvar
                  </Button>
                </div>
              </form>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
