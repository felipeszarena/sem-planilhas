import Link from "next/link";
import { requestTime } from "@/lib/time";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Panel, Stat } from "@/components/dashboard/ui";
import { buildClients } from "@/lib/clients";
import { repo } from "@/lib/data";
import {
  ACTIVITY_KIND_LABELS,
  brl,
  contractStatusClass,
  contractStatusLabel,
  daysAgoLabel,
  formatDate,
  proposalAcceptedTotal,
  proposalStatusClass,
  proposalStatusLabel,
  receivableStatusClass,
  receivableStatusLabel,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata = { title: "Cliente" };

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = repo();
  const lead = await r.getLead(id);
  if (!lead) notFound();
  const [contracts, receivables, activities, proposals] = await Promise.all([
    r.listContracts(),
    r.listReceivables(),
    r.listActivities(id),
    r.listProposals(),
  ]);
  const now = requestTime();
  const row = buildClients([lead], contracts, receivables, activities, now)[0];
  const cs = contracts.filter((c) => c.lead_id === id);
  const ps = proposals.filter((p) => p.lead_id === id);
  const rs = receivables.filter((x) => x.lead_id === id);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/dashboard/clients" className="text-xs text-muted-foreground hover:text-foreground">
        ← Clientes
      </Link>
      <div className="mt-4">
        <PageHeader
          eyebrow={`Cliente desde ${formatDate(lead.created_at)}`}
          title={lead.company ?? lead.name}
          description={[lead.company ? lead.name : null, lead.email, lead.whatsapp].filter(Boolean).join(" · ")}
          actions={
            <Link
              href={`/dashboard/leads?lead=${lead.id}`}
              className="flex h-8 items-center rounded-lg border border-border/60 px-3 text-xs text-muted-foreground hover:text-foreground"
            >
              Abrir ficha no funil
            </Link>
          }
        />
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Contratado" value={brl.format(row?.contracted ?? 0)} />
        <Stat label="Recebido" value={brl.format(row?.received ?? 0)} tone={row?.received ? "success" : undefined} />
        <Stat
          label="A receber"
          value={brl.format(row?.pending ?? 0)}
          hint={row?.overdue ? `${row.overdue} vencida(s)` : undefined}
          tone={row?.overdue ? "danger" : undefined}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Panel title="Contratos">
            {cs.length === 0 ? (
              <p className="p-4 text-xs text-muted-foreground">Nenhum contrato.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {cs.map((c) => (
                  <li key={c.id}>
                    <Link href={`/dashboard/contracts/${c.id}`} className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-secondary/40">
                      <div className="min-w-0">
                        <p className="truncate text-sm">{c.title}</p>
                        <p className="font-mono text-xs text-muted-foreground">{c.value != null ? brl.format(c.value) : "—"}</p>
                      </div>
                      <Badge variant="outline" className={cn("font-mono text-[9px]", contractStatusClass(c.status))}>
                        {contractStatusLabel(c.status).toUpperCase()}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Propostas">
            {ps.length === 0 ? (
              <p className="p-4 text-xs text-muted-foreground">Nenhuma proposta.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {ps.map((p) => (
                  <li key={p.id}>
                    <Link href={`/dashboard/proposals/${p.id}`} className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-secondary/40">
                      <div className="min-w-0">
                        <p className="truncate text-sm">{p.title}</p>
                        <p className="font-mono text-xs text-muted-foreground">{brl.format(proposalAcceptedTotal(p))}</p>
                      </div>
                      <Badge variant="outline" className={cn("font-mono text-[9px]", proposalStatusClass(p.status))}>
                        {proposalStatusLabel(p.status).toUpperCase()}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Parcelas">
            {rs.length === 0 ? (
              <p className="p-4 text-xs text-muted-foreground">Nenhuma cobrança.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {rs.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{x.description}</p>
                      <p className="text-xs text-muted-foreground">vence {formatDate(x.due_date)}</p>
                    </div>
                    <span className="font-mono text-sm">{brl.format(x.amount)}</span>
                    <Badge variant="outline" className={cn("font-mono text-[9px]", receivableStatusClass(x, now))}>
                      {receivableStatusLabel(x, now).toUpperCase()}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title="Histórico">
          {activities.length === 0 ? (
            <div className="p-4">
              <EmptyState title="Sem histórico" hint="Cada contato, proposta, contrato e pagamento entra aqui." />
            </div>
          ) : (
            <ol className="space-y-4 border-l border-border/60 py-4 pl-6 pr-4 ml-4">
              {activities.map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute -left-[27px] top-1.5 h-1.5 w-1.5 rounded-full bg-foreground/40" />
                  <p className="text-sm">{a.text}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {ACTIVITY_KIND_LABELS[a.kind]} · {daysAgoLabel(a.created_at, now)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
