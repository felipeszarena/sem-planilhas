"use client";

import { useState } from "react";
import { Check, Download, MessageSquareText, PenLine } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Reveal } from "@/components/motion/reveal";
import { PoweredBy, StudioMark, studioStyle } from "@/components/public/studio-chrome";
import {
  brl,
  formatDate,
  SIGNER_DOC_TYPES,
  type Contract,
  type SignerDocType,
  type StudioSettings,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const DOC_PLACEHOLDER: Record<SignerDocType, string> = {
  CPF: "000.000.000-00",
  CNPJ: "00.000.000/0000-00",
  NIF: "123456789",
  Outro: "Número do documento fiscal",
};

/** Página pública de assinatura — portada do sistema de origem. */
export function ContractView({
  contract,
  studio,
  contratante,
  preview,
  openRevisions,
  hash,
}: {
  contract: Contract;
  studio: StudioSettings;
  contratante: string | null;
  preview: boolean;
  /** Cláusulas (índices) com pedido de revisão em aberto. */
  openRevisions: number[];
  /** Hash do conteúdo assinado: curto para exibir e completo no title. */
  hash: { short: string; full: string } | null;
}) {
  const [docType, setDocType] = useState<SignerDocType>("CPF");
  const [state, setState] = useState<"idle" | "sending" | "done">(
    contract.status === "signed" ? "done" : "idle"
  );
  const [revising, setRevising] = useState<number | null>(null);
  const [sendingRevision, setSendingRevision] = useState(false);
  const [requested, setRequested] = useState<number[]>(openRevisions);
  const signed = contract.status === "signed";
  const canRevise = contract.status === "sent" && state !== "done" && !preview;

  async function requestRevision(e: React.FormEvent<HTMLFormElement>, index: number) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setSendingRevision(true);
    try {
      const res = await fetch("/api/public/contract/revision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: contract.token,
          clause_index: index,
          request: data.request,
          requester: data.requester,
          website: data.website,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setRequested((r) => [...r, index]);
      setRevising(null);
      toast.success("Pedido enviado", { description: "O estúdio revisa e te avisa por e-mail." });
    } catch {
      toast.error("Não foi possível enviar o pedido", { description: "Tente de novo ou fale com o estúdio." });
    } finally {
      setSendingRevision(false);
    }
  }

  async function sign(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setState("sending");
    try {
      const res = await fetch("/api/public/contract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: contract.token,
          name: data.name,
          doc: data.doc,
          doc_type: docType,
          address: data.address,
          agreed: data.agreed === "on",
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("done");
      toast.success("Contrato assinado");
    } catch {
      setState("idle");
      toast.error("Não foi possível assinar", { description: "Tente de novo ou fale com o estúdio." });
    }
  }

  return (
    <div className="print-doc min-h-dvh bg-background" style={studioStyle(studio)}>
      {preview && (
        <div className="sticky top-0 z-40 border-b border-info/40 bg-info/15 px-4 py-2 text-center text-xs text-info-text backdrop-blur print:hidden">
          Pré-visualização do que o cliente vê.
        </div>
      )}
      <div className="mx-auto max-w-2xl px-6 py-16 md:py-24">
        <Reveal y={12}>
          <div className="flex items-center justify-between gap-4">
            <StudioMark studio={studio} label="Contrato" />
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[10px]",
                signed && "border-success/40 bg-success/10 text-success-text",
                contract.status === "cancelled" && "border-danger/40 bg-danger/10 text-danger-text"
              )}
            >
              {signed ? "ASSINADO" : contract.status === "cancelled" ? "CANCELADO" : contract.status === "draft" ? "RASCUNHO" : "AGUARDANDO ASSINATURA"}
            </Badge>
          </div>
          <h1 className="mt-8 font-display text-3xl tracking-tight md:text-4xl">{contract.title}</h1>
          {contract.value != null && (
            <p className="mt-3 font-mono text-sm text-muted-foreground">{brl.format(contract.value)}</p>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            leadingIcon={Download}
            className="mt-4 print:hidden"
            onClick={() => window.print()}
          >
            Baixar PDF
          </Button>
        </Reveal>

        <section className="mt-10 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border/60 bg-card/40 p-4">
            <p className="label-micro mb-2">Contratada</p>
            <p className="text-sm font-medium">{studio.legal_name || studio.studio_name}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {[studio.tax_id, studio.address].filter(Boolean).join(" · ")}
              {studio.signer_name && (
                <>
                  <br />
                  Representada por {studio.signer_name}
                  {studio.signer_role && `, ${studio.signer_role}`}
                </>
              )}
            </p>
          </div>
          <div className="rounded-lg border border-border/60 bg-card/40 p-4">
            <p className="label-micro mb-2">Contratante</p>
            <p className="text-sm font-medium">{signed ? contract.signer_name : (contratante ?? "—")}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {signed
                ? `${contract.signer_doc_type} ${contract.signer_doc} · ${contract.signer_address}`
                : "Dados informados no ato da assinatura."}
            </p>
          </div>
        </section>

        <ol className="mt-10 space-y-6">
          {contract.clauses.map((c, i) => (
            <li key={i} className="break-inside-avoid">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <p className="label-micro">Cláusula {i + 1}ª</p>
                {requested.includes(i) && (
                  <Badge variant="outline" className="border-warning/40 bg-warning/10 font-mono text-[9px] text-warning-text print:hidden">
                    REVISÃO PEDIDA
                  </Badge>
                )}
                {canRevise && revising !== i && (
                  <button
                    type="button"
                    onClick={() => setRevising(i)}
                    className="ml-auto inline-flex items-center gap-1 text-[11px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline print:hidden"
                  >
                    <MessageSquareText className="h-3 w-3" />
                    Pedir revisão
                  </button>
                )}
              </div>
              {c.title && <h2 className="text-sm font-medium">{c.title}</h2>}
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{c.body}</p>
              {revising === i && (
                <form
                  onSubmit={(e) => requestRevision(e, i)}
                  className="mt-3 space-y-3 rounded-lg border border-border/60 bg-card p-4 print:hidden"
                >
                  <label className="block space-y-1.5 text-xs text-muted-foreground">
                    O que você quer rever nesta cláusula?
                    <Textarea name="request" rows={3} required maxLength={1500} />
                  </label>
                  <label className="block space-y-1.5 text-xs text-muted-foreground">
                    Seu nome
                    <Input name="requester" required autoComplete="name" maxLength={160} />
                  </label>
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={() => setRevising(null)}>
                      Cancelar
                    </Button>
                    <Button type="submit" size="sm" loading={sendingRevision}>
                      Enviar pedido
                    </Button>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ol>

        <Separator className="my-12" />

        {state === "done" ? (
          <div className="rounded-lg border border-success/30 bg-success/10 p-8">
            <p className="flex items-center gap-2 font-medium text-success-text">
              <Check className="h-4 w-4" />
              Contrato assinado.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {signed
                ? `Assinado por ${contract.signer_name} em ${formatDate(contract.signed_at)}. Este link é a sua via.`
                : "Obrigado! Guarde este link — ele é a sua via do contrato."}
            </p>
            {hash && (
              <p className="mt-3 font-mono text-[11px] text-muted-foreground" title={hash.full}>
                Código de verificação: {hash.short}
              </p>
            )}
          </div>
        ) : contract.status !== "sent" ? (
          <div className="rounded-lg border border-dashed border-border/60 p-8 text-sm text-muted-foreground">
            {contract.status === "cancelled"
              ? "Este contrato foi cancelado pelo estúdio."
              : "Rascunho — a assinatura fica disponível quando o contrato for enviado."}
          </div>
        ) : (
          <form onSubmit={sign} className="space-y-5 rounded-lg border border-border/60 bg-card p-6 print:hidden">
            <label className="block space-y-1.5 text-xs text-muted-foreground">
              Nome completo ou razão social
              <Input name="name" required autoComplete="name" />
            </label>
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Tipo de documento</p>
              <div className="flex flex-wrap gap-1.5">
                {SIGNER_DOC_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setDocType(type)}
                    aria-pressed={docType === type}
                    className={cn(
                      "min-h-9 rounded-full border px-3 py-1 text-xs transition-colors",
                      docType === type
                        ? "border-foreground bg-foreground text-background"
                        : "border-border/60 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {type}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">Brasil: CPF ou CNPJ. Portugal/Europa: NIF.</p>
            </div>
            <label className="block space-y-1.5 text-xs text-muted-foreground">
              Número do {docType}
              <Input name="doc" placeholder={DOC_PLACEHOLDER[docType]} required />
            </label>
            <label className="block space-y-1.5 text-xs text-muted-foreground">
              Endereço fiscal
              <Textarea name="address" rows={2} placeholder="Rua, número, cidade, CEP, país" required />
            </label>
            <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
              <input type="checkbox" name="agreed" required className="mt-1" />
              Li e concordo com os termos deste contrato.
            </label>
            <Button
              type="submit"
              className="w-full hover:shadow-[0_0_0_1px_var(--studio)]"
              loading={state === "sending"}
              leadingIcon={PenLine}
            >
              Assinar contrato
            </Button>
          </form>
        )}

        <PoweredBy />
      </div>
    </div>
  );
}
