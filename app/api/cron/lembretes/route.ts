import { NextResponse } from "next/server";
import { repo } from "@/lib/data";
import { lembreteDevido, tituloLembrete } from "@/lib/lembretes";
import { emailLayout, mailConfigured, sendEmail } from "@/lib/mailer";
import { brl, formatDate } from "@/lib/types";

/**
 * Lembrete de vencimento das parcelas — chamado uma vez por dia pelo
 * Vercel Cron (`vercel.json`), que manda `Authorization: Bearer
 * <CRON_SECRET>`. Sem CRON_SECRET a rota não roda: sem ela qualquer um
 * dispararia e-mails para os clientes do estúdio.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Defina CRON_SECRET" }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const r = repo();
  const settings = await r.getSettings();
  if (!settings.reminders) return NextResponse.json({ ok: true, enviados: 0, motivo: "lembretes desligados" });
  if (!mailConfigured()) return NextResponse.json({ ok: true, enviados: 0, motivo: "Resend não configurado" });

  const agora = Date.now();
  const [receivables, leads] = await Promise.all([r.listReceivables(), r.listLeads()]);
  let enviados = 0;
  let semEmail = 0;
  for (const rec of receivables) {
    const devido = lembreteDevido(rec, agora);
    if (!devido) continue;
    const lead = leads.find((l) => l.id === rec.lead_id);
    if (!lead?.email) {
      semEmail++;
      continue;
    }
    const pagamento = rec.payment_url?.trim();
    const link = pagamento && /^https?:\/\//.test(pagamento) ? pagamento : null;
    const ok = await sendEmail(settings, {
      to: lead.email,
      subject: `${settings.studio_name} — ${tituloLembrete(devido).toLowerCase()}`,
      html: emailLayout(settings, {
        eyebrow: "Lembrete de pagamento",
        heading: tituloLembrete(devido),
        body: [
          `Olá, ${lead.name.split(" ")[0]}! ${rec.description}: ${brl.format(rec.amount)}, com vencimento em ${formatDate(rec.due_date)}.`,
          ...(pagamento && !link ? [`Pix copia e cola: ${pagamento}`] : []),
          devido.momento === "atrasado"
            ? "Se já pagou, desconsidere este e-mail e, se puder, nos mande o comprovante."
            : "Qualquer dúvida, é só responder este e-mail.",
        ],
        cta: link ? { label: "Pagar agora", url: link } : undefined,
      }),
    });
    if (!ok) continue;
    enviados++;
    await r.updateReceivable(rec.id, { reminded_at: new Date(agora).toISOString() });
    if (rec.lead_id) {
      await r.addActivity({
        lead_id: rec.lead_id,
        kind: "payment",
        text: `Lembrete de vencimento enviado: ${rec.description}`,
        author: null,
      });
    }
  }
  return NextResponse.json({ ok: true, enviados, semEmail });
}
