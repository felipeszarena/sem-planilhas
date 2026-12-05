import type { Metadata } from "next";
import { requestTime } from "@/lib/time";
import { notFound } from "next/navigation";
import { ProposalView } from "@/components/public/proposal-view";
import { repo } from "@/lib/data";
import { proposalExpired } from "@/lib/types";

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ preview?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const [p, s] = await Promise.all([repo().getProposalByToken(token), repo().getSettings()]);
  return {
    title: { absolute: p ? `${p.title} — ${s.studio_name}` : "Proposta" },
    robots: { index: false, follow: false },
  };
}

export default async function PublicProposalPage({ params, searchParams }: Props) {
  const { token } = await params;
  const { preview } = await searchParams;
  if (!/^[0-9a-f]{32}$/.test(token)) notFound();
  const r = repo();
  const [proposal, studio] = await Promise.all([r.getProposalByToken(token), r.getSettings()]);
  if (!proposal) notFound();

  const isPreview = preview === "1";
  // Visualização do cliente: conta, e a 1ª abertura vira evento na timeline.
  if (!isPreview && proposal.status === "sent") {
    await r.updateProposal(proposal.id, {
      view_count: proposal.view_count + 1,
      viewed_at: new Date().toISOString(),
    });
    if (proposal.view_count === 0 && proposal.lead_id) {
      await r.addActivity({
        lead_id: proposal.lead_id,
        kind: "proposal",
        text: "Cliente abriu a proposta pela primeira vez",
        author: null,
      });
    }
  }

  return (
    <ProposalView
      proposal={proposal}
      studio={studio}
      expired={proposalExpired(proposal, requestTime())}
      preview={isPreview}
    />
  );
}
