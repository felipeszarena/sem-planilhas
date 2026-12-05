import { NextResponse } from "next/server";
import { repo } from "@/lib/data";
import { emailLayout, sendEmail } from "@/lib/mailer";
import { clientIp, rateLimited } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site-url";

/** Pedido de revisão de uma cláusula, feito pelo cliente na página de assinatura. */
export async function POST(req: Request) {
  if (rateLimited(`revision:${clientIp(req)}`, 6)) {
    return NextResponse.json({ error: "Muitas tentativas" }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const t = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const token = t(body?.token, 64);
  const request = t(body?.request, 1500);
  const requester = t(body?.requester, 160);
  const index = body?.clause_index;
  // Honeypot: robô preenche o campo escondido e recebe ok sem gravar nada.
  if (t(body?.website, 200)) return NextResponse.json({ ok: true });
  if (!/^[0-9a-f]{32}$/.test(token) || !request || !requester || !Number.isInteger(index) || index < 0) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const r = repo();
  const c = await r.getContractByToken(token);
  if (!c) return NextResponse.json({ error: "Contrato não encontrado" }, { status: 404 });
  if (c.status !== "sent") {
    return NextResponse.json({ error: "Contrato indisponível para revisão" }, { status: 409 });
  }
  const clause = c.clauses[index];
  if (!clause) return NextResponse.json({ error: "Cláusula não encontrada" }, { status: 400 });

  await r.createRevision({
    contract_id: c.id,
    clause_index: index,
    clause_title: clause.title,
    request,
    requester,
  });
  if (c.lead_id) {
    await r.addActivity({
      lead_id: c.lead_id,
      kind: "contract",
      text: `${requester} pediu revisão da cláusula ${index + 1}ª (${clause.title || "sem título"})`,
      author: null,
    });
  }

  const settings = await r.getSettings();
  if (settings.email) {
    const base = await siteUrl();
    await sendEmail(settings, {
      to: settings.email,
      subject: `Pedido de revisão: ${c.title}`,
      html: emailLayout(settings, {
        eyebrow: "Pedido de revisão",
        heading: `${requester} pediu revisão da cláusula ${index + 1}ª`,
        body: [clause.title || "Cláusula sem título", `“${request}”`],
        cta: { label: "Abrir contrato", url: `${base}/dashboard/contracts/${c.id}` },
      }),
    });
  }
  return NextResponse.json({ ok: true });
}
