import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContractView } from "@/components/public/contract-view";
import { shortHash } from "@/lib/contract-hash";
import { repo } from "@/lib/data";

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ preview?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const [c, s] = await Promise.all([repo().getContractByToken(token), repo().getSettings()]);
  return {
    title: { absolute: c ? `${c.title} — ${s.studio_name}` : "Contrato" },
    robots: { index: false, follow: false },
  };
}

export default async function PublicContractPage({ params, searchParams }: Props) {
  const { token } = await params;
  const { preview } = await searchParams;
  if (!/^[0-9a-f]{32}$/.test(token)) notFound();
  const r = repo();
  const [contract, studio] = await Promise.all([r.getContractByToken(token), r.getSettings()]);
  if (!contract) notFound();
  const [lead, revisions] = await Promise.all([
    contract.lead_id ? r.getLead(contract.lead_id) : null,
    r.listRevisions(contract.id),
  ]);
  if (preview !== "1" && contract.status === "sent") {
    await r.updateContract(contract.id, { view_count: contract.view_count + 1 });
  }
  return (
    <ContractView
      contract={contract}
      studio={studio}
      contratante={lead ? (lead.company ?? lead.name) : null}
      preview={preview === "1"}
      openRevisions={[...new Set(revisions.filter((x) => x.status === "aberta").map((x) => x.clause_index))]}
      hash={contract.content_hash ? { short: shortHash(contract.content_hash), full: contract.content_hash } : null}
    />
  );
}
