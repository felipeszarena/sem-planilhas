import { notFound } from "next/navigation";
import { requestTime } from "@/lib/time";
import { ContractEditor } from "@/components/dashboard/contract-editor";
import { hashConfere, shortHash } from "@/lib/contract-hash";
import { repo } from "@/lib/data";
import { siteUrl } from "@/lib/site-url";

export const metadata = { title: "Contrato" };

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = repo();
  const contract = await r.getContract(id);
  if (!contract) notFound();
  const [leads, receivables, studio, base, revisions] = await Promise.all([
    r.listLeads(),
    r.listReceivables(),
    r.getSettings(),
    siteUrl(),
    r.listRevisions(contract.id),
  ]);
  return (
    <ContractEditor
      key={contract.updated_at}
      contract={contract}
      leads={leads}
      receivables={receivables.filter((x) => x.contract_id === contract.id)}
      studio={studio}
      revisions={revisions}
      hash={
        contract.content_hash
          ? { short: shortHash(contract.content_hash), full: contract.content_hash, ok: hashConfere(contract, studio) }
          : null
      }
      publicUrl={`${base}/c/${contract.token}`}
      now={requestTime()}
    />
  );
}
