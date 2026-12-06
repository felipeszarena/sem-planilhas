import { destinoDoGatilho, lerFunil } from "@/lib/funil";
import { NextResponse } from "next/server";
import { requestTime } from "@/lib/time";
import { repo } from "@/lib/data";
import { emailLayout, sendEmail } from "@/lib/mailer";
import { clientIp, rateLimited } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site-url";
import { brl, proposalAcceptedTotal, proposalExpired } from "@/lib/types";
import { emitir } from "@/lib/webhooks";
import { propostaApi } from "@/lib/integracoes";

/** Aceite público da proposta — com os itens removíveis que o cliente tirou. */
export async function POST(req: Request) {
  if (rateLimited(`proposal:${clientIp(req)}`, 6)) {
    return NextResponse.json({ error: "Muitas tentativas" }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 160) : "";
  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 200) : "";
  if (!/^[0-9a-f]{32}$/.test(token) || !name || body?.agreed !== true) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const r = repo();
  const p = await r.getProposalByToken(token);
  if (!p) return NextResponse.json({ error: "Proposta não encontrada" }, { status: 404 });
  if (p.status === "accepted") return NextResponse.json({ ok: true });
  if (p.status !== "sent" || proposalExpired(p, requestTime())) {
    return NextResponse.json({ error: "Proposta indisponível para aceite" }, { status: 409 });
  }

  // Só itens removíveis podem sair — o resto é ignorado em silêncio.
  const removed: number[] = Array.isArray(body?.removed)
    ? body.removed.filter(
        (i: unknown): i is number =>
          typeof i === "number" && Number.isInteger(i) && p.scope[i]?.flex === "removivel"
      )
    : [];

  const accepted = await r.updateProposal(p.id, {
    status: "accepted",
    accepted_at: new Date().toISOString(),
    signer_name: name,
    signer_email: email || null,
    removed,
  });
  const total = proposalAcceptedTotal({ scope: p.scope, removed });
  if (accepted) emitir("proposta.aceita", propostaApi(accepted));

  if (p.lead_id) {
    const lead = await r.getLead(p.lead_id);
    const destino = lead && destinoDoGatilho(lerFunil(await r.getSettings()), lead.stage, "proposta_aceita");
    await r.updateLead(p.lead_id, { ...(destino ? { stage: destino } : {}), value: total });
    if (lead && destino) await r.addActivity({ lead_id: lead.id, kind: "stage", text: "Mudou de fase: proposta aceita", author: null, from_stage: lead.stage, to_stage: destino });
    await r.addActivity({
      lead_id: p.lead_id,
      kind: "proposal",
      text: `Proposta aceita por ${name}${removed.length ? ` (sem ${removed.length} ${removed.length === 1 ? "item" : "itens"})` : ""} — ${brl.format(total)}`,
      author: null,
    });
  }

  const settings = await r.getSettings();
  if (settings.email && accepted) {
    const base = await siteUrl();
    await sendEmail(settings, {
      to: settings.email,
      subject: `Proposta aceita: ${p.title}`,
      html: emailLayout(settings, {
        eyebrow: "Proposta aceita",
        heading: `${name} aceitou a proposta`,
        body: [`${p.title} — ${brl.format(total)}.`, "Próximo passo: gerar o contrato em 1 clique."],
        cta: { label: "Gerar contrato", url: `${base}/dashboard/proposals/${p.id}` },
      }),
    });
  }
  return NextResponse.json({ ok: true });
}
