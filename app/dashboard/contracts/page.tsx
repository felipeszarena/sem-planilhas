import Link from "next/link";
import { requestTime } from "@/lib/time";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, PageHeader, Panel, SelectNative } from "@/components/dashboard/ui";
import { createContract } from "@/app/dashboard/actions";
import { repo } from "@/lib/data";
import { CONTRACT_TEMPLATES } from "@/lib/templates";
import { brl, contractStatusClass, contractStatusLabel, daysAgoLabel } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata = { title: "Contratos" };

export default async function ContractsPage() {
  const r = repo();
  const [contracts, leads, receivables] = await Promise.all([
    r.listContracts(),
    r.listLeads(),
    r.listReceivables(),
  ]);
  const now = requestTime();
  const leadName = (id: string | null) => {
    const l = leads.find((x) => x.id === id);
    return l ? (l.company ?? l.name) : "Sem cliente";
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Comercial"
        title="Contratos"
        description="Modelos com cláusulas prontas, assinatura por link com CPF, CNPJ ou NIF, e parcelas geradas a partir do valor."
      />

      <Panel title="Novo contrato" className="mb-6">
        <form action={createContract} className="flex flex-wrap items-end gap-3 p-4">
          <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-xs text-muted-foreground">
            Cliente
            <SelectNative name="lead_id" defaultValue="">
              <option value="">Sem cliente (definir depois)</option>
              {leads
                .filter((l) => l.stage !== "perdido")
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                    {l.company ? ` — ${l.company}` : ""}
                  </option>
                ))}
            </SelectNative>
          </label>
          <label className="flex min-w-44 flex-1 flex-col gap-1.5 text-xs text-muted-foreground">
            Modelo
            <SelectNative name="template">
              {CONTRACT_TEMPLATES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </SelectNative>
          </label>
          <label className="flex w-36 flex-col gap-1.5 text-xs text-muted-foreground">
            Valor (R$)
            <Input name="value" inputMode="numeric" placeholder="10000" />
          </label>
          <Button type="submit">
            <Plus className="h-4 w-4" />
            Criar e editar
          </Button>
        </form>
        <p className="border-t border-border/60 px-4 py-2.5 text-[11px] text-muted-foreground">
          Dica: proposta aceita gera o contrato sozinha, com o escopo aceito e o valor final.
        </p>
      </Panel>

      {contracts.length === 0 ? (
        <EmptyState title="Nenhum contrato ainda" hint="Contratos nascem de uma proposta aceita ou direto daqui." />
      ) : (
        <Panel>
          <div className="hidden grid-cols-[minmax(0,1fr)_170px_120px_110px] gap-3 border-b border-border/60 px-4 py-2.5 lg:grid">
            {["Contrato", "Status", "Valor", "Parcelas"].map((h) => (
              <span key={h} className="label-micro">
                {h}
              </span>
            ))}
          </div>
          <ul className="divide-y divide-border/60">
            {contracts.map((c) => {
              const recs = receivables.filter((x) => x.contract_id === c.id);
              const paid = recs.filter((x) => x.status === "pago").length;
              return (
                <li key={c.id}>
                  <Link
                    href={`/dashboard/contracts/${c.id}`}
                    className="grid gap-1 px-4 py-3 transition-colors hover:bg-secondary/40 lg:grid-cols-[minmax(0,1fr)_170px_120px_110px] lg:items-center lg:gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{c.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {leadName(c.lead_id)} · {daysAgoLabel(c.created_at, now)}
                      </p>
                    </div>
                    <span>
                      <Badge variant="outline" className={cn("font-mono text-[9px]", contractStatusClass(c.status))}>
                        {contractStatusLabel(c.status).toUpperCase()}
                      </Badge>
                    </span>
                    <span className="font-mono text-sm">{c.value != null ? brl.format(c.value) : "—"}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {recs.length ? `${paid}/${recs.length} pagas` : "—"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </div>
  );
}
