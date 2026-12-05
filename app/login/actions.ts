"use server";

import { createAuthClient, generateMagicLinkToken, isOwner } from "@/lib/auth";
import { repo } from "@/lib/data";
import { emailLayout, mailConfigured, sendEmail } from "@/lib/mailer";
import { siteUrl } from "@/lib/site-url";

/**
 * Pede o magic link. Resposta sempre igual (não revela quem tem acesso).
 * Com Resend: link gerado no servidor e enviado pelo e-mail do estúdio.
 * Sem Resend: e-mail padrão do Supabase (limite baixo de envios por hora).
 */
export async function requestMagicLink(email: string): Promise<{ ok: boolean }> {
  const clean = email.trim().toLowerCase().slice(0, 200);
  if (!isOwner(clean)) return { ok: true };
  const base = await siteUrl();

  if (mailConfigured()) {
    const token = await generateMagicLinkToken(clean);
    if (token) {
      const settings = await repo().getSettings().catch(() => null);
      if (settings) {
        await sendEmail(settings, {
          to: clean,
          subject: `Seu acesso ao Sem Planilhas — ${settings.studio_name}`,
          html: emailLayout(settings, {
            eyebrow: "Acesso",
            heading: "Entrar no Sem Planilhas",
            body: ["Clique no botão para entrar. O link vale por 1 hora e só funciona uma vez."],
            cta: { label: "Entrar", url: `${base}/auth/confirm?token_hash=${token}&type=magiclink` },
          }),
        });
        return { ok: true };
      }
    }
  }
  const supabase = await createAuthClient();
  await supabase.auth.signInWithOtp({
    email: clean,
    options: { emailRedirectTo: `${base}/auth/callback`, shouldCreateUser: true },
  });
  return { ok: true };
}
