import Link from "next/link";
import { requestTime } from "@/lib/time";
import { ArrowRight, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Panel, Stat } from "@/components/dashboard/ui";
import { repo } from "@/lib/data";
import { comFunil, lerFunil, nomeDaFase } from "@/lib/funil";
import { previsaoPorMes, proximoPassoDoLead } from "@/lib/pipeline";
import {
  ACTIVITY_KIND_LABELS,
  brl,
  CLOSED_STAGES,
  daysAgoLabel,
  lastTouchOf,
  leadIdleDays,
  leadTemperature,
  proposalTotal,
  receivableOverdue,
  STALL_DAYS,
  temperatureMeta,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata = { title: "Visão geral" };

export default async function OverviewPage() {
  const r = repo();
  const [settings, leadsCrus, activities, proposals, receivables] = await Promise.all([
    r.getSettings(),
    r.listLeads(),
    r.listActivities(),
    r.listProposals(),
    r.listReceivables(),
  ]);
  const funil = lerFunil(settings);
  const leads = comFunil(leadsCrus, funil);
  const now = requestTime();
  const monthStart = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime();
  const in30 = now + 30 * 864e5;

  const open = leads.filter((l) => !CLOSED_STAGES.includes(l.stage));
  const pipeline = open.reduce((s, l) => s + (l.value ?? 0), 0);
  const won = leads.filter((l) => l.stage === "ganho").length;
  const lost = leads.filter((l) => l.stage === "perdido").length;
  const conversion = won + lost > 0 ? Math.round((won / (won + lost)) * 100) : null;

  const pending = receivables.filter((x) => x.status === "pendente");
  const overdue = pending.filter((x) => receivableOverdue(x, now));
  const dueSoon = pending
    .filter((x) => new Date(x.due_date).getTime() <= in30)
    .reduce((s, x) => s + x.amount, 0);
  const receivedMonth = receivables
    .filter((x) => x.status === "pago" && x.paid_at && new Date(x.paid_at).getTime() >= monthStart)
    .reduce((s, x) => s + x.amount, 0);

  const sentProposals = proposals.filter((p) => p.status === "sent");

  // Próximo passo vencido ou para hoje vem primeiro; depois os parados e os novos.
  const queue = open
    .map((l) => ({
      lead: l,
      idle: leadIdleDays(l, lastTouchOf(l, activities), now),
      passo: proximoPassoDoLead(l, now),
    }))
    .map((x) => ({
      ...x,
      passo: x.passo && (x.passo.estado === "vencido" || x.passo.estado === "hoje") ? x.passo : null,
    }))
    .filter((x) => x.passo || x.idle >= STALL_DAYS || x.lead.stage === funil.fases[0].id)
    .sort((a, b) => Number(Boolean(b.passo)) - Number(Boolean(a.passo)) || (a.passo?.dias ?? 0) - (b.passo?.dias ?? 0) || b.idle - a.idle)
    .slice(0, 6);

  const previsao = previsaoPorMes(leads, now, 4);
  const linhasPrevisao = [
    ...(previsao.atrasados.leads.length ? [previsao.atrasados] : []),
    ...previsao.meses,
    ...(previsao.depois.leads.length ? [previsao.depois] : []),
  ];

  const funnel = [...funil.fases.map((f) => ({ key: f.id, label: f.nome })), { key: "ganho", label: funil.ganho }].map((s) => ({
    ...s,
    count: leads.filter((l) => l.stage === s.key).length,
    value: leads.filter((l) => l.stage === s.key).reduce((sum, l) => sum + (l.value ?? 0), 0),
  }));
  const maxCount = Math.max(1, ...funnel.map((f) => f.count));

  const leadName = (id: string) => leads.find((l) => l.id === id)?.name ?? "Lead removido";
  const viewed = proposals
    .filter((p) => p.viewed_at && p.status === "sent")
    .sort((a, b) => (b.viewed_at ?? "").localeCompare(a.viewed_at ?? ""))
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow={settings.studio_name}
        title="Visão geral"
        description="O que está na mesa, o que precisa de resposta e o que entra no caixa."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Pipeline aberto"
          value={brl.format(pipeline)}
          hint={`${open.length} ${open.length === 1 ? "negócio" : "negócios"} em andamento`}
        />
        <Stat
          label="Propostas na mesa"
          value={String(sentProposals.length)}
          hint={brl.format(sentProposals.reduce((s, p) => s + proposalTotal(p), 0))}
          tone={sentProposals.length ? "info" : undefined}
        />
        <Stat
          label="A receber · 30 dias"
          value={brl.format(dueSoon)}
          hint={overdue.length ? `${overdue.length} ${overdue.length === 1 ? "parcela vencida" : "parcelas vencidas"}` : "Nada vencido"}
          tone={overdue.length ? "danger" : undefined}
        />
        <Stat
          label="Recebido no mês"
          value={brl.format(receivedMonth)}
          hint={conversion != null ? `Conversão ${conversion}% (ganhos × perdidos)` : "Sem negócios fechados ainda"}
          tone={receivedMonth ? "success" : undefined}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Responder hoje"
          action={
            <Link href="/dashboard/leads" className="text-xs text-muted-foreground hover:text-foreground">
              Ver funil
            </Link>
          }
        >
          {queue.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="Tudo respondido"
                hint={`Próximos passos vencidos, leads novos e negócios parados há ${STALL_DAYS}+ dias aparecem aqui.`}
              />
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {queue.map(({ lead, idle, passo }) => {
                const temp = leadTemperature(lead, lastTouchOf(lead, activities), now, funil.fases.find((f) => f.id === lead.stage)?.chance);
                return (
                  <li key={lead.id}>
                    <Link
                      href={`/dashboard/leads?lead=${lead.id}`}
                      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/40"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {lead.name}
                          {lead.company && (
                            <span className="font-normal text-muted-foreground"> · {lead.company}</span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {passo
                            ? passo.texto
                            : [
                                nomeDaFase(funil, lead.stage),
                                lead.service,
                                lead.value != null ? brl.format(lead.value) : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                        </p>
                      </div>
                      {temp && (
                        <Badge variant="outline" className={cn("font-mono text-[9px]", temperatureMeta(temp).className)}>
                          {temperatureMeta(temp).label.toUpperCase()}
                        </Badge>
                      )}
                      {passo ? (
                        <Badge
                          variant="outline"
                          title="Próximo passo combinado para o lead"
                          className={cn(
                            "font-mono text-[9px]",
                            passo.estado === "vencido" ? "border-danger/40 bg-danger/10 text-danger-text" : "border-info/40 bg-info/10 text-info-text"
                          )}
                        >
                          {passo.estado === "vencido" ? "PASSO VENCIDO" : "PASSO HOJE"}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          title="Dias sem movimento (nota, mudança de estágio, proposta)"
                          className={cn(
                            "font-mono text-[9px]",
                            idle >= STALL_DAYS ? "border-warning/40 bg-warning/10 text-warning-text" : "border-info/40 bg-info/10 text-info-text"
                          )}
                        >
                          {idle >= STALL_DAYS ? `PARADO HÁ ${idle}D` : "NOVO"}
                        </Badge>
                      )}
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Funil">
          <div className="space-y-3 p-4">
            {funnel.map((f) => (
              <div key={f.key}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">{f.label}</span>
                  <span className="font-mono">
                    {f.count}
                    {f.value > 0 && <span className="text-muted-foreground"> · {brl.format(f.value)}</span>}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary/60">
                  <div
                    className={cn("h-full rounded-full", f.key === "ganho" ? "bg-success" : "bg-foreground/60")}
                    style={{ width: `${(f.count / maxCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            <p className="pt-1 text-[11px] text-muted-foreground">
              {lost} {lost === 1 ? "perdido" : "perdidos"} fora do gráfico · conversão calculada sobre negócios encerrados.
            </p>
          </div>
        </Panel>
      </div>

      <Panel
        title="Previsão de fechamento"
        className="mt-6"
        action={<span className="text-[11px] text-muted-foreground">ponderado = valor × chance de fechar</span>}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="border-b border-border/60 text-left">
                <th className="label-micro px-4 py-2 font-normal">Mês</th>
                <th className="label-micro px-4 py-2 text-right font-normal">Negócios</th>
                <th className="label-micro px-4 py-2 text-right font-normal">Total</th>
                <th className="label-micro px-4 py-2 text-right font-normal">Ponderado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {linhasPrevisao.map((g) => (
                <tr key={g.chave} className={cn(g.chave === "atrasados" && "text-danger-text")}>
                  <td className="px-4 py-2.5">
                    {g.rotulo}
                    {g.leads.length > 0 && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {g.leads.map((l) => l.company ?? l.name).join(", ")}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">{g.leads.length}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{brl.format(g.total)}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{brl.format(g.ponderado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {previsao.semData.leads.length > 0 && (
          <p className="border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
            {previsao.semData.leads.length}{" "}
            {previsao.semData.leads.length === 1 ? "negócio sem fechamento previsto" : "negócios sem fechamento previsto"} (
            {brl.format(previsao.semData.total)}) — defina na ficha do lead.
          </p>
        )}
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Movimentos recentes">
          {activities.length === 0 ? (
            <div className="p-4">
              <EmptyState title="Sem movimentos" hint="Cada lead, proposta, contrato e pagamento deixa um rastro aqui." />
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {activities.slice(0, 8).map((a) => (
                <li key={a.id} className="flex items-start gap-3 px-4 py-3">
                  <span className="label-micro mt-0.5 w-20 shrink-0">{ACTIVITY_KIND_LABELS[a.kind]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">{a.text}</p>
                    <p className="text-xs text-muted-foreground">
                      <Link href={`/dashboard/leads?lead=${a.lead_id}`} className="hover:text-foreground">
                        {leadName(a.lead_id)}
                      </Link>{" "}
                      · {daysAgoLabel(a.created_at, now)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Propostas abertas pelo cliente">
          {viewed.length === 0 ? (
            <div className="p-4">
              <EmptyState title="Nenhuma visualização ainda" hint="Quando o cliente abre o link da proposta, ela aparece aqui com a contagem." />
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {viewed.map((p) => (
                <li key={p.id}>
                  <Link href={`/dashboard/proposals/${p.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/40">
                    <Eye className="h-4 w-4 shrink-0 text-info-text" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{p.title}</p>
                      <p className="text-xs text-muted-foreground">
                        vista {p.view_count}× · última {daysAgoLabel(p.viewed_at!, now)}
                      </p>
                    </div>
                    <span className="font-mono text-xs">{brl.format(proposalTotal(p))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
