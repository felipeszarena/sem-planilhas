import "server-only";
import { repo } from "@/lib/data";
import { ACOES, aplicarAcao, type Acao, type NotaProspect, type Prospect } from "@/lib/prospeccao";
import { emitir } from "@/lib/webhooks";
import { empresaApi } from "@/lib/integracoes";

export const TEXTO_ACAO: Record<Acao, string> = { abordei: "Abordou", qualificar: "Marcou como prioridade", adiar: "Adiou por um dia", descartar: "Descartou", respondeu: "Recebeu resposta", reenviei: "Retomou a conversa", encerrar: "Encerrou" };

/** Aplica uma ação do dia numa empresa, de onde vier (painel, Telegram, link do Discord). */
export async function aplicarNoBanco(id: string, acao: Acao, opts: { motivo?: string | null; origem?: string; agora?: number } = {}): Promise<{ ok: true; p: Prospect } | { ok: false; error: string }> {
  if (!ACOES.includes(acao)) return { ok: false, error: "Ação inválida." };
  const r = repo();
  const p = await r.getProspect(id);
  const agora = opts.agora ?? Date.now();
  const patch = p && aplicarAcao(p, acao, agora, opts.motivo ?? null);
  if (!p || !patch) return { ok: false, error: "Essa empresa já mudou de situação." };
  const nota: NotaProspect = { em: new Date(agora).toISOString(), texto: `${TEXTO_ACAO[acao]}${acao === "descartar" ? `: ${patch.motivo}` : ""}${opts.origem ? ` (${opts.origem})` : ""}`, tipo: "acao" };
  patch.notas = [...(p.notas ?? []), nota].slice(-200);
  const atualizado = await r.updateProspect(id, patch, p.status);
  if (atualizado && (acao === "abordei" || acao === "respondeu")) emitir(acao === "abordei" ? "empresa.abordada" : "empresa.respondeu", empresaApi(atualizado));
  return atualizado ? { ok: true, p: atualizado } : { ok: false, error: "Essa empresa já mudou de situação." };
}
