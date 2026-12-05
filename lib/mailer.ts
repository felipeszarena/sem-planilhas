import "server-only";
import type { StudioSettings } from "@/lib/types";

/**
 * E-mails transacionais via Resend (REST, sem SDK).
 * Sem RESEND_API_KEY, nada é enviado e as telas oferecem "copiar link".
 */

export function mailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

function fromAddress(studio: StudioSettings): string {
  return (
    process.env.EMAIL_FROM ??
    `${studio.studio_name} <onboarding@resend.dev>`
  );
}

export async function sendEmail(
  studio: StudioSettings,
  msg: { to: string; subject: string; html: string; replyTo?: string }
): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromAddress(studio),
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        reply_to: msg.replyTo ?? (studio.email || undefined),
      }),
    });
    if (!res.ok) console.error("[mailer] resend", res.status, await res.text());
    return res.ok;
  } catch (error) {
    console.error("[mailer]", error);
    return false;
  }
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Shell escuro, tipografia neutra — identidade dos e-mails do Sem Planilhas. */
export function emailLayout(
  studio: StudioSettings,
  opts: { eyebrow: string; heading: string; body: string[]; cta?: { label: string; url: string } }
): string {
  const paragraphs = opts.body
    .map((p) => `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#a3a3a3">${esc(p)}</p>`)
    .join("");
  const cta = opts.cta
    ? `<a href="${esc(opts.cta.url)}" style="display:inline-block;margin-top:12px;padding:12px 20px;border-radius:999px;background:#ededed;color:#0f0f0f;font-size:14px;font-weight:600;text-decoration:none">${esc(opts.cta.label)}</a>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#0f0f0f;font-family:Geist,Inter,system-ui,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0f0f0f;padding:40px 16px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;border:1px solid #262626;border-radius:16px;background:#141414;padding:32px">
<tr><td>
<p style="margin:0 0 24px;font-family:ui-monospace,Menlo,monospace;font-size:10px;letter-spacing:0.18em;text-transform:uppercase;color:#8a8a8a">${esc(opts.eyebrow)} · ${esc(studio.studio_name)}</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;letter-spacing:-0.02em;color:#ededed;font-weight:600">${esc(opts.heading)}</h1>
${paragraphs}${cta}
</td></tr></table>
<p style="margin:24px 0 0;font-family:ui-monospace,Menlo,monospace;font-size:10px;letter-spacing:0.18em;color:#5c5c5c">FEITO COM SEM PLANILHAS</p>
</td></tr></table></body></html>`;
}
