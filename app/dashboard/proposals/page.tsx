import Link from "next/link";
import { requestTime } from "@/lib/time";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, SelectNative } from "@/components/dashboard/ui";
import { createProposal } from "@/app/dashboard/actions";
import { repo } from "@/lib/data";
import { PROPOSAL_TEMPLATES } from "@/lib/templates";
import {
  brl,
  daysAgoLabel,
  proposalAcceptedTotal,
  proposalExpired,
  proposalStatusClass,
  proposalStatusLabel,
  proposalTotal,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata = { title: "Propostas" };

export default async function ProposalsPage() {
  const r = repo();
  const [proposals, leads] = await Promise.all([r.listProposals(), r.listLeads()]);
  const now = requestTime();
  const leadName = (id: string | null) => {
    const l = leads.find((x) => x.id === id);
    return l ? (l.company ?? l.name) : "Sem cliente";
  };
  const openLeads = leads.filter((l) => l.stage !== "perdido");

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Comercial"
        title="Propostas"
        description="Escopo aberto item a item, com preço e flexibilidade. O cliente aceita pelo link — e você vê quantas vezes ele abriu."
      />

      <Panel title="Nova proposta" className="mb-6">
        <form action={createProposal} className="flex flex-wrap items-end gap-3 p-4">
          <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-xs text-muted-foreground">
            Cliente
            <SelectNative name="lead_id" defaultValue="">
              <option value="">Sem cliente (definir depois)</option>
              {openLeads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                  {l.company ? ` — ${l.company}` : ""}
                </option>
              ))}
            </SelectNative>
          </label>
          <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-xs text-muted-foreground">
            Modelo
            <SelectNative name="template" defaultValue={PROPOSAL_TEMPLATES[0].key}>
              {PROPOSAL_TEMPLATES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
              <option value="">Em branco</option>
            </SelectNative>
          </label>
          <Button type="submit">
            <Plus className="h-4 w-4" />
            Criar e editar
          </Button>
        </form>
      </Panel>

      {proposals.length === 0 ? (
        <EmptyState title="Nenhuma proposta ainda" hint="Crie a primeira a partir de um modelo — ou direto da ficha de um lead no funil." />
      ) : (
        <Panel>
          <div className="hidden grid-cols-[minmax(0,1fr)_140px_120px_110px_100px] gap-3 border-b border-border/60 px-4 py-2.5 lg:grid">
            {["Proposta", "Status", "Valor", "Visualizações", "Criada"].map((h) => (
              <span key={h} className="label-micro">
                {h}
              </span>
            ))}
          </div>
          <ul className="divide-y divide-border/60">
            {proposals.map((p) => {
              const expired = proposalExpired(p, now);
              const value = p.status === "accepted" ? proposalAcceptedTotal(p) : proposalTotal(p);
              return (
                <li key={p.id}>
                  <Link
                    href={`/dashboard/proposals/${p.id}`}
                    className="grid gap-1 px-4 py-3 transition-colors hover:bg-secondary/40 lg:grid-cols-[minmax(0,1fr)_140px_120px_110px_100px] lg:items-center lg:gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{leadName(p.lead_id)}</p>
                    </div>
                    <span>
                      <Badge variant="outline" className={cn("font-mono text-[9px]", proposalStatusClass(p.status, expired))}>
                        {(expired ? "Expirada" : proposalStatusLabel(p.status)).toUpperCase()}
                      </Badge>
                    </span>
                    <span className="font-mono text-sm">{brl.format(value)}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {p.view_count > 0 ? `${p.view_count}× · ${daysAgoLabel(p.viewed_at!, now)}` : "—"}
                    </span>
                    <span className="text-xs text-muted-foreground">{daysAgoLabel(p.created_at, now)}</span>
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
