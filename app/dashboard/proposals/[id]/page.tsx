import { notFound } from "next/navigation";
import { requestTime } from "@/lib/time";
import { ProposalEditor } from "@/components/dashboard/proposal-editor";
import { repo } from "@/lib/data";
import { siteUrl } from "@/lib/site-url";

export const metadata = { title: "Proposta" };

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = repo();
  const proposal = await r.getProposal(id);
  if (!proposal) notFound();
  const [leads, contracts, base] = await Promise.all([r.listLeads(), r.listContracts(), siteUrl()]);
  return (
    <ProposalEditor
      key={proposal.updated_at}
      proposal={proposal}
      leads={leads}
      contract={contracts.find((c) => c.proposal_id === proposal.id) ?? null}
      publicUrl={`${base}/p/${proposal.token}`}
      now={requestTime()}
    />
  );
}
