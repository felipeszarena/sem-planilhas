import { InboxLista, type Aviso } from "@/components/dashboard/inbox";
import { PageHeader } from "@/components/dashboard/ui";
import { repo } from "@/lib/data";
import { lerFunil } from "@/lib/funil";
import { requestTime } from "@/lib/time";
import { brl, receivableOverdue } from "@/lib/types";

export const metadata = { title: "Inbox" };

export default async function Pagina() {
  const r = repo();
  const [settings, prospects, leads, propostas, parcelas] = await Promise.all([r.getSettings(), r.listProspects(), r.listLeads(), r.listProposals(), r.listReceivables()]);
  const { prospeccao } = settings;
  const entrada = lerFunil(settings).fases[0].id;
  const now = requestTime();
  const nome = (id: string | null) => leads.find((l) => l.id === id)?.name ?? "Cliente";
  const avisos: Aviso[] = [
    ...(!prospeccao?.perfil ? [{ id: "perfil", titulo: "Conte sobre o seu negócio", texto: "Sem isso, a pesquisa não sabe quem procurar.", href: "/comecar", acao: "Começar" }] : []),
    ...(prospeccao?.perfil && !prospeccao.ia && !prospeccao.api && !prospeccao.mcp ? [{ id: "ia", titulo: "Conecte a sua IA", texto: "É ela que faz a pesquisa do dia.", href: "/dashboard/conexoes", acao: "Conectar" }] : []),
    ...leads.filter((l) => l.stage === entrada).map((l) => ({ id: `l${l.id}`, titulo: `${l.name} ${l.source === "formulario" ? "chegou pelo formulário" : "é um lead novo"}`, texto: l.message ?? l.company ?? "", href: `/dashboard/leads?lead=${l.id}`, acao: "Abrir lead" })),
    ...propostas.filter((p) => p.status === "sent" && p.viewed_at).map((p) => ({ id: `p${p.id}`, titulo: `${nome(p.lead_id)} abriu a proposta`, texto: `${p.title}. Vista ${p.view_count} ${p.view_count === 1 ? "vez" : "vezes"}.`, href: `/dashboard/proposals/${p.id}`, acao: "Ver proposta" })),
    ...parcelas.filter((p) => p.status === "pendente" && receivableOverdue(p, now)).map((p) => ({ id: `r${p.id}`, titulo: `Parcela vencida: ${brl.format(p.amount)}`, texto: p.description, href: "/dashboard/receivables", acao: "Ver parcela" })),
  ];
  return <div className="mx-auto max-w-4xl"><PageHeader title="Inbox" description="Tudo que espera uma ação sua, num lugar só." /><InboxLista respostas={prospects.filter((p) => p.status === "respondeu")} avisos={avisos} /></div>;
}
