import { lerFunil } from "@/lib/funil";
import { NextResponse } from "next/server";
import { repo } from "@/lib/data";
import { emailLayout, sendEmail } from "@/lib/mailer";
import { clientIp, rateLimited } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site-url";
import { ownerEmails } from "@/lib/auth";
import { emitir } from "@/lib/webhooks";
import { leadApi } from "@/lib/integracoes";

/** Formulário público (/f) → lead novo no funil + aviso ao estúdio. */
export async function POST(req: Request) {
  if (rateLimited(`lead:${clientIp(req)}`, 5)) {
    return NextResponse.json({ error: "Muitas tentativas" }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }
  // Honeypot: bots preenchem o campo invisível — responde ok e descarta.
  if (body.website) return NextResponse.json({ ok: true });

  const s = (v: unknown, max: number) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
  const name = s(body.name, 120);
  const email = s(body.email, 200);
  if (!name || !email || !/^\S+@\S+\.\S+$/.test(email)) {
    return NextResponse.json({ error: "Nome e e-mail válidos são obrigatórios" }, { status: 400 });
  }

  const r = repo();
  const lead = await r.createLead({
    name,
    email,
    whatsapp: s(body.whatsapp, 40),
    company: s(body.company, 120),
    service: s(body.service, 120),
    budget: s(body.budget, 80),
    message: s(body.message, 2000),
    source: "formulario",
    stage: lerFunil(await r.getSettings()).fases[0].id,
    value: null,
    notes: null,
    lost_reason: null,
  });
  emitir("lead.novo", leadApi(lead));
  await r.addActivity({
    lead_id: lead.id,
    kind: "system",
    text: "Lead entrou pelo formulário",
    author: null,
  });

  const settings = await r.getSettings();
  const to = settings.email || ownerEmails()[0];
  if (to) {
    const base = await siteUrl();
    await sendEmail(settings, {
      to,
      replyTo: email,
      subject: `Novo lead: ${name}${lead.company ? ` (${lead.company})` : ""}`,
      html: emailLayout(settings, {
        eyebrow: "Novo lead",
        heading: `${name} quer conversar`,
        body: [
          [lead.service, lead.budget].filter(Boolean).join(" · ") || "Sem serviço/orçamento informado.",
          lead.message ?? "",
        ].filter(Boolean),
        cta: { label: "Abrir no funil", url: `${base}/dashboard/leads?lead=${lead.id}` },
      }),
    });
  }
  return NextResponse.json({ ok: true });
}
