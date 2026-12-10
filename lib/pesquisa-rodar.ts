import "server-only";
import { repo } from "@/lib/data";
import { lerIcps, GERAL } from "@/lib/icp";
import { buscarFeed, gerador } from "@/lib/ia";
import { pesquisar } from "@/lib/pesquisa";
import { CONFIG_VAZIA, faltaNoPerfil, type ProspeccaoConfig, type UltimaPesquisa } from "@/lib/prospeccao";
import { emitir } from "@/lib/webhooks";
import { empresaApi } from "@/lib/integracoes";
import { chavesDaBase } from "./identidade.ts";

export type Rodada = { ok: true; novas: number; lidas: number; icp: string | null } | { ok: false; error: string };

/** Pesquisa com a chave de API da pessoa: geral ou de um ICP. Grava as empresas e o resultado. */
export async function rodarPesquisa(icpId: string, origem: UltimaPesquisa["origem"], max = 20): Promise<Rodada> {
  const r = repo();
  const settings = await r.getSettings();
  const cfg: ProspeccaoConfig = { ...CONFIG_VAZIA, ...settings.prospeccao };
  if (!cfg.perfil || faltaNoPerfil(cfg.perfil).length) return { ok: false, error: "Responda o seu cliente ideal em Meu negócio antes de pesquisar." };
  if (!cfg.api) return { ok: false, error: "Ligue a sua IA em Conexões: pela chave de API, o sistema pesquisa sozinho." };
  const icps = lerIcps(cfg.icps);
  const icp = icpId === GERAL ? null : icps.find((i) => i.id === icpId);
  if (icp === undefined) return { ok: false, error: "Esse ICP não existe mais. Atualize a página." };

  const agora = Date.now();
  const gravar = (ultima: UltimaPesquisa) => r.updateSettings({ prospeccao: { ...cfg, ultima, pesquisa_em: ultima.em } });
  try {
    const existentes = chavesDaBase(await r.listProspects());
    const res = await pesquisar({ geral: cfg.perfil, icp, gerar: gerador(cfg.api), buscar: buscarFeed, existentes, agora, max });
    if (res.novas.length) for (const p of await r.createProspects(res.novas)) emitir("empresa.nova", empresaApi(p));
    await gravar({ em: new Date(agora).toISOString(), icp: icp?.id ?? null, novas: res.novas.length, lidas: res.lidas, erro: null, origem });
    return { ok: true, novas: res.novas.length, lidas: res.lidas, icp: icp?.nome ?? null };
  } catch (e) {
    const error = (e as Error).message.slice(0, 300) || "A pesquisa falhou.";
    await gravar({ em: new Date(agora).toISOString(), icp: icp?.id ?? null, novas: 0, lidas: 0, erro: error, origem }).catch(() => {});
    return { ok: false, error };
  }
}
