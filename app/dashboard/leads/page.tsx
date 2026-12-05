import { Suspense } from "react";
import { LeadsBoard } from "@/components/dashboard/leads-board";
import { repo } from "@/lib/data";
import { lerFunil } from "@/lib/funil";
import { requestTime } from "@/lib/time";

export const metadata = { title: "Leads" };

export default async function LeadsPage() {
  const r = repo();
  const [settings, leads, atividades, propostas, prospects] = await Promise.all([r.getSettings(), r.listLeads(), r.listActivities(), r.listProposals(), r.listProspects()]);
  return <Suspense><LeadsBoard leads={leads} atividades={atividades} propostas={propostas} prospects={prospects} funil={lerFunil(settings)} servicos={settings.services} now={requestTime()} /></Suspense>;
}
