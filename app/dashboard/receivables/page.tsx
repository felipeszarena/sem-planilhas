import { ReceivablesList } from "@/components/dashboard/receivables-list";
import { requestTime } from "@/lib/time";
import { PageHeader, Stat } from "@/components/dashboard/ui";
import { repo } from "@/lib/data";
import { brl, receivableOverdue } from "@/lib/types";

export const metadata = { title: "Recebimentos" };

export default async function ReceivablesPage() {
  const r = repo();
  const [receivables, leads] = await Promise.all([r.listReceivables(), r.listLeads()]);
  const now = requestTime();
  const sum = (xs: typeof receivables) => xs.reduce((s, x) => s + x.amount, 0);
  const pending = receivables.filter((x) => x.status === "pendente");
  const overdue = pending.filter((x) => receivableOverdue(x, now));
  const paid = receivables.filter((x) => x.status === "pago");

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Relacionamento"
        title="Recebimentos"
        description="Parcelas de contrato e cobranças avulsas. Marque como recebido e o pagamento entra no histórico do cliente."
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label="A receber" value={brl.format(sum(pending))} hint={`${pending.length} em aberto`} tone={pending.length ? "warning" : undefined} />
        <Stat label="Vencido" value={brl.format(sum(overdue))} hint={overdue.length ? "Cobre hoje" : "Nada vencido"} tone={overdue.length ? "danger" : undefined} />
        <Stat label="Recebido (total)" value={brl.format(sum(paid))} hint={`${paid.length} pagamentos`} tone={paid.length ? "success" : undefined} />
      </div>
      <ReceivablesList receivables={receivables} leads={leads} now={now} />
    </div>
  );
}
