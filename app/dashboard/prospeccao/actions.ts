"use server";

import { revalidatePath } from "next/cache";
import { assertSession } from "@/lib/auth";
import { isDemo, repo } from "@/lib/data";
import { lerFunil } from "@/lib/funil";
import { resetDemo } from "@/lib/data/demo";
import { lerEdicao, mudarStatus, STATUS_PROSPECT, CANAIS, CONFIG_VAZIA, exemplos, faltaNoPerfil, IAS, lerPerfil, type Acao, type NotaProspect, type Prospect, type ProspeccaoConfig, type StatusProspect } from "@/lib/prospeccao";
import { requestTime } from "@/lib/time";
import { aplicarNoBanco } from "@/lib/acoes";
import { faltaNoIcp, lerIcps, nomeDoIcp, GERAL } from "@/lib/icp";
import { exemplosDoIcp } from "@/lib/prospeccao";
import { rodarPesquisa } from "@/lib/pesquisa-rodar";
import { gerador } from "@/lib/ia";
import { icpOrganizadoDeExemplo, lerIcpOrganizado, MAX_TEXTO, MIN_TEXTO, pedidoOrganizarIcp } from "@/lib/icp-ia";
import type { Icp } from "@/lib/icp";
import { emitir } from "@/lib/webhooks";
import { empresaApi, leadApi } from "@/lib/integracoes";

type Resultado = { ok: boolean; error?: string };
const ok = (): Resultado => {
  revalidatePath("/dashboard", "layout");
  return { ok: true };
};
const erro = (error: string): Resultado => ({ ok: false, error });

async function gravarConfig(patch: Partial<ProspeccaoConfig>) {
  const r = repo();
  const { prospeccao } = await r.getSettings();
  await r.updateSettings({ prospeccao: { ...CONFIG_VAZIA, ...prospeccao, ...patch } });
}

const anotar = (p: Prospect, texto: string, tipo: NotaProspect["tipo"]): NotaProspect[] => [...(p.notas ?? []), { em: new Date(requestTime()).toISOString(), texto, tipo }].slice(-200);

export async function editarProspect(id: string, raw: unknown): Promise<Resultado> {
  await assertSession();
  const patch = lerEdicao(raw);
  if ("erro" in patch) return erro(patch.erro);
  return (await repo().updateProspect(id, patch)) ? ok() : erro("Empresa não encontrada.");
}

export async function anotarProspect(id: string, texto: string): Promise<Resultado> {
  await assertSession();
  const t = texto.trim().slice(0, 1000);
  const p = await repo().getProspect(id);
  if (!p) return erro("Empresa não encontrada.");
  if (!t) return erro("Escreva algo.");
  await repo().updateProspect(id, { notas: anotar(p, t, "nota") });
  return ok();
}

/** Pelo quadro ou pelo menu. "Virou lead" passa por virarLead, que cria o lead. */
export async function moverProspect(id: string, para: StatusProspect): Promise<Resultado> {
  await assertSession();
  if (!(para in STATUS_PROSPECT)) return erro("Etapa inválida.");
  const p = await repo().getProspect(id);
  const patch = p && mudarStatus(p, para, requestTime());
  if (!p || !patch) return erro("Essa empresa não pode ir para essa etapa.");
  patch.notas = anotar(p, `Moveu para ${STATUS_PROSPECT[para]}`, "acao");
  const movida = await repo().updateProspect(id, patch, p.status);
  if (!movida) return erro("Essa empresa já mudou de situação.");
  if (para === "abordada" || para === "respondeu") emitir(para === "abordada" ? "empresa.abordada" : "empresa.respondeu", empresaApi(movida));
  return ok();
}

export async function excluirProspect(id: string): Promise<Resultado> {
  await assertSession();
  await repo().deleteProspect(id);
  return ok();
}

export async function criarProspect(raw: unknown): Promise<Resultado> {
  await assertSession();
  const d = lerEdicao({ empresa: "", fato: "", ...(raw as object) });
  if ("erro" in d) return erro(d.erro);
  const [criada] = await repo().createProspects([{ empresa: d.empresa!, fato: d.fato!, contato: d.contato ?? null, cargo: d.cargo ?? null, fonte: d.fonte || "Adicionada à mão", fonte_url: d.fonte_url ?? null, combina: d.combina ?? "", email: d.email ?? null, linkedin: d.linkedin ?? null, site: d.site ?? null, fato_em: null, nota: 50, status: "fila", qualificada: false, adiada_ate: null, ultimo_toque: null, retomadas: 0, motivo: null, lead_id: null, anterior: null, notas: [], icp: null }]);
  if (criada) emitir("empresa.nova", empresaApi(criada));
  return ok();
}

export async function agir(id: string, acao: Acao, motivo: string | null = null): Promise<Resultado> {
  await assertSession();
  const r = await aplicarNoBanco(id, acao, { motivo, agora: requestTime() });
  if (!r.ok) {
    ok();
    return erro(r.error === "Ação inválida." ? r.error : "Essa empresa já mudou de situação. Atualizei a lista.");
  }
  return ok();
}

export async function desfazer(id: string): Promise<Resultado> {
  await assertSession();
  const p = await repo().getProspect(id);
  if (!p?.anterior || p.status === "lead") return erro("Não dá mais para desfazer.");
  await repo().updateProspect(id, { ...p.anterior, anterior: null }, p.status);
  return ok();
}

/** Quem respondeu entra no funil com o motivo da conversa. */
export async function virarLead(id: string): Promise<Resultado & { leadId?: string }> {
  await assertSession();
  const r = repo();
  const p = await r.getProspect(id);
  if (!p) return erro("Empresa não encontrada.");
  if (p.lead_id) return { ok: true, leadId: p.lead_id };
  // Trava antes de criar: dois cliques não viram dois leads.
  if (p.status !== "respondeu" || !(await r.updateProspect(id, { status: "lead", anterior: null }, "respondeu"))) return erro("Essa empresa já mudou de situação.");
  try {
    const funil = lerFunil(await r.getSettings());
    const lead = await r.createLead({ name: p.contato ?? p.empresa, email: p.email, whatsapp: null, company: p.empresa, service: null, budget: null, message: `Motivo da conversa: a ${p.empresa} ${p.fato}. Fonte: ${p.fonte}.`, source: "prospeccao", stage: (funil.fases.find((f) => f.id === "contato") ?? funil.fases[0]).id, value: null, notes: null, lost_reason: null });
    const comLead = await r.updateProspect(id, { lead_id: lead.id });
    emitir("lead.novo", leadApi(lead));
    if (comLead) emitir("empresa.lead", empresaApi(comLead));
    await r.addActivity({ lead_id: lead.id, kind: "system", text: "Veio da prospecção, depois de responder à abordagem", author: null });
    ok();
    return { ok: true, leadId: lead.id };
  } catch (e) {
    await r.updateProspect(id, { status: "respondeu" }, "lead");
    console.error("virarLead", e);
    return erro("Não consegui criar o lead. Tente de novo.");
  }
}

/** Perfil geral e, quando vierem, os ICPs (a lista inteira substitui a salva). */
/** A IA da pessoa (pela chave de API) organiza o texto livre no perfil e nos ICPs. Nada é salvo aqui: volta para revisão. */
export async function organizarIcp(texto: string): Promise<{ ok: true; perfil: ReturnType<typeof lerPerfil>; icps: Icp[] } | { ok: false; error: string }> {
  await assertSession();
  const t = String(texto ?? "").trim();
  if (t.length < MIN_TEXTO) return { ok: false, error: "Conte um pouco mais: quem é o cliente, o que ele vive antes de precisar de você." };
  if (isDemo()) return { ok: true, ...icpOrganizadoDeExemplo(t) };
  const c: ProspeccaoConfig = { ...CONFIG_VAZIA, ...(await repo().getSettings()).prospeccao };
  if (!c.api) return { ok: false, error: "Ligue a chave de API em Conexões, ou use Copiar pedido e cole na sua IA." };
  try {
    const resposta = await gerador(c.api)(pedidoOrganizarIcp(t.slice(0, MAX_TEXTO), c.perfil, lerIcps(c.icps)));
    const r = lerIcpOrganizado(resposta);
    return r ? { ok: true, ...r } : { ok: false, error: "A IA respondeu fora do formato. Tente de novo." };
  } catch (e) {
    return { ok: false, error: (e as Error).message.slice(0, 200) || "A IA não respondeu." };
  }
}

export async function salvarPerfil(raw: unknown, icpsRaw?: unknown): Promise<Resultado> {
  await assertSession();
  const perfil = lerPerfil(raw);
  if (faltaNoPerfil(perfil).length) return erro("Responda o que falta para continuar.");
  if (icpsRaw === undefined) {
    await gravarConfig({ perfil });
    return ok();
  }
  const icps = lerIcps(icpsRaw);
  const nomes = Array.isArray(icpsRaw) ? icpsRaw.filter((x) => x && typeof x === "object").length : 0;
  if (icps.length < Math.min(nomes, 8)) return erro("Todo ICP precisa de um nome.");
  const falta = icps.map(faltaNoIcp).find(Boolean);
  if (falta) return erro(falta);
  await gravarConfig({ perfil, icps });
  return ok();
}

/** Só no demo: marca a conexão como feita, sem falar com nenhum serviço. */
export async function simularConexao(tipo: "ia" | "canal", nome: string | null): Promise<Resultado> {
  await assertSession();
  if (!isDemo()) return erro("A conexão real ainda está em construção.");
  if (nome !== null && !(tipo === "ia" ? IAS : CANAIS).includes(nome)) return erro("Opção inválida.");
  await gravarConfig(tipo === "ia" ? { ia: nome } : { canal: nome });
  return ok();
}

/** Só no demo: coloca empresas fictícias na fila, sem repetir quem já está na base.
 * Com um ICP, as empresas vêm marcadas com ele. */
export async function pesquisarExemplo(icpId: string = GERAL): Promise<Resultado & { novas?: number; icp?: string | null }> {
  await assertSession();
  if (!isDemo()) {
    const r = await rodarPesquisa(icpId, "manual");
    ok();
    return r.ok ? { ok: true, novas: r.novas, icp: r.icp } : erro(r.error);
  }
  const r = repo();
  const now = requestTime();
  const ja = new Set((await r.listProspects()).map((p) => p.empresa));
  const icps = lerIcps((await r.getSettings()).prospeccao?.icps);
  const icp = icpId === GERAL ? null : icps.find((i) => i.id === icpId);
  if (icp === undefined) return erro("Esse ICP não existe mais. Atualize a página.");
  const novas = icp ? exemplosDoIcp(now, icp, ja) : exemplos(now).filter((p) => !ja.has(p.empresa));
  await r.createProspects(novas);
  await gravarConfig({ pesquisa_em: new Date(now).toISOString() });
  ok();
  return { ok: true, novas: novas.length, icp: nomeDoIcp(icps, icp?.id) };
}

export async function recomecarDemo(): Promise<Resultado> {
  await assertSession();
  if (!isDemo()) return erro("Só no modo demo.");
  resetDemo();
  return ok();
}
