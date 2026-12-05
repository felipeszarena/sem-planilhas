import { Clientes } from "@/components/dashboard/clientes";
import { buildClients } from "@/lib/clients";
import { repo } from "@/lib/data";
import { requestTime } from "@/lib/time";

export const metadata = { title: "Clientes" };

export default async function ClientsPage() {
  const r = repo();
  const [settings, leads, contracts, receivables, activities] = await Promise.all([r.getSettings(), r.listLeads(), r.listContracts(), r.listReceivables(), r.listActivities()]);
  const now = requestTime();
  return <Clientes clientes={buildClients(leads, contracts, receivables, activities, now)} servicos={settings.services} now={now} />;
}
