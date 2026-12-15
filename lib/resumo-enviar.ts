import "server-only";
import { ownerEmails } from "@/lib/auth";
import { repo } from "@/lib/data";
import { emailLayout, mailConfigured, sendEmail } from "@/lib/mailer";
import { lerMeta } from "@/lib/meta";
import { CONFIG_VAZIA } from "@/lib/prospeccao";
import { numerosDoResumo, textoDoResumo } from "@/lib/resumo";
import { FUSO_PADRAO, relogio } from "@/lib/rotinas";

/** Para quem vai o resumo: o e-mail do estúdio (Configurações) ou o primeiro dono. */
export const destinoDoResumo = (emailEstudio: string | null | undefined) => emailEstudio?.trim() || ownerEmails()[0] || null;

/** Monta e manda o resumo de ontem. Registra o dia do envio para não repetir. */
export async function enviarResumo(base: string, agora = Date.now()): Promise<{ ok: true; para: string } | { ok: false; error: string }> {
  if (!mailConfigured()) return { ok: false, error: "Configure o Resend (RESEND_API_KEY) para mandar o resumo por e-mail." };
  const r = repo();
  const settings = await r.getSettings();
  const cfg = { ...CONFIG_VAZIA, ...settings.prospeccao };
  const para = destinoDoResumo(settings.email);
  if (!para) return { ok: false, error: "Preencha o e-mail do estúdio em Configurações." };
  const fuso = cfg.fuso || FUSO_PADRAO;
  const [prospects, leads, proposals, contracts, receivables] = await Promise.all([r.listProspects(), r.listLeads(), r.listProposals(), r.listContracts(), r.listReceivables()]);
  const t = textoDoResumo(numerosDoResumo({ prospects, leads, proposals, contracts, receivables }, agora, fuso), lerMeta(cfg.meta));
  const ok = await sendEmail(settings, { to: para, subject: t.assunto, html: emailLayout(settings, { eyebrow: "Resumo do dia", heading: t.titulo, body: t.linhas, cta: { label: "Abrir a prospecção", url: `${base}/dashboard/prospeccao` } }) });
  if (!ok) return { ok: false, error: "O Resend não aceitou o envio. Confira a chave e o domínio do remetente (EMAIL_FROM)." };
  const atual = (await r.getSettings()).prospeccao;
  await r.updateSettings({ prospeccao: { ...CONFIG_VAZIA, ...atual, resumo_em: relogio(agora, fuso).data } });
  return { ok: true, para };
}
