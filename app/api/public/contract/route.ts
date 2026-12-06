import { lerFunil, nomeDaFase } from "@/lib/funil";
import { NextResponse } from "next/server";
import { contractContentHash } from "@/lib/contract-hash";
import { repo } from "@/lib/data";
import { emailLayout, sendEmail } from "@/lib/mailer";
import { clientIp, rateLimited } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site-url";
import { brl, SIGNER_DOC_TYPES } from "@/lib/types";
import { emitir } from "@/lib/webhooks";
import { contratoApi } from "@/lib/integracoes";

/** Assinatura pública do contrato (nome + documento fiscal + endereço). */
export async function POST(req: Request) {
  if (rateLimited(`contract:${clientIp(req)}`, 6)) {
    return NextResponse.json({ error: "Muitas tentativas" }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const t = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const token = t(body?.token, 64);
  const name = t(body?.name, 160);
  const doc = t(body?.doc, 40);
  const address = t(body?.address, 400);
  const docType = SIGNER_DOC_TYPES.includes(body?.doc_type) ? body.doc_type : "Outro";
  if (!/^[0-9a-f]{32}$/.test(token) || !name || !doc || !address || body?.agreed !== true) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const r = repo();
  const c = await r.getContractByToken(token);
  if (!c) return NextResponse.json({ error: "Contrato não encontrado" }, { status: 404 });
  if (c.status === "signed") return NextResponse.json({ ok: true });
  if (c.status !== "sent") {
    return NextResponse.json({ error: "Contrato indisponível para assinatura" }, { status: 409 });
  }

  const settings = await r.getSettings();
  const assinado = await r.updateContract(c.id, {
    status: "signed",
    signed_at: new Date().toISOString(),
    signer_name: name,
    signer_doc_type: docType,
    signer_doc: doc,
    signer_address: address,
    // Impressão digital do que foi assinado (o painel avisa se mudar depois).
    content_hash: contractContentHash(c, settings),
  });
  if (assinado) emitir("contrato.assinado", contratoApi(assinado));

  const lead = c.lead_id ? await r.getLead(c.lead_id) : null;
  if (lead) {
    await r.updateLead(lead.id, { stage: "ganho", value: c.value ?? lead.value });
    await r.addActivity({
      lead_id: lead.id,
      kind: "contract",
      text: `Contrato assinado por ${name} (${docType})`,
      author: null,
    });
    if (lead.stage !== "ganho") {
      await r.addActivity({
        lead_id: lead.id,
        kind: "stage",
        text: `Movido para ${nomeDaFase(lerFunil(settings), "ganho")} (contrato assinado)`,
        author: null,
        from_stage: lead.stage,
        to_stage: "ganho",
      });
    }
  }

  const base = await siteUrl();
  if (settings.email) {
    await sendEmail(settings, {
      to: settings.email,
      subject: `Contrato assinado: ${c.title}`,
      html: emailLayout(settings, {
        eyebrow: "Contrato assinado",
        heading: `${name} assinou o contrato`,
        body: [`${c.title}${c.value != null ? ` — ${brl.format(c.value)}` : ""}.`, "Próximo passo: gerar as parcelas de cobrança."],
        cta: { label: "Abrir contrato", url: `${base}/dashboard/contracts/${c.id}` },
      }),
    });
  }
  if (lead?.email) {
    await sendEmail(settings, {
      to: lead.email,
      subject: `Contrato assinado — ${settings.studio_name}`,
      html: emailLayout(settings, {
        eyebrow: "Contrato assinado",
        heading: "Tudo certo, contrato assinado.",
        body: ["Guarde este link: a via assinada fica sempre disponível nele."],
        cta: { label: "Ver contrato assinado", url: `${base}/c/${c.token}` },
      }),
    });
  }
  return NextResponse.json({ ok: true });
}
