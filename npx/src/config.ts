import { readFileSync, existsSync } from "node:fs";

export type Faixa = "foco" | "radar";
/** Recorte do cliente ideal para pesquisas específicas. Campo ausente = usa o geral. */
export type Icp = { id: string; nome: string; clienteIdeal: string; sinal?: string; fontes?: string[]; feeds?: { nome: string; url: string }[]; convite?: string };

export type Config = {
  negocio: { nome: string; oferta: string; clienteIdeal: string; sinal?: string; foraDoPerfil: string; fontes: string[]; idioma: string };
  icps?: Icp[];
  faixas: Record<Faixa, string>;
  regua: { convite: string; posAceite: string; followUp: string };
  voce: { nome: string; frase: string };
  ritmo: { metaDiaria: number; pesquisaPorDia: number; inicio: number; fim: number; intervaloMin: number; porAlerta: number; horaReativacao: number; diasParaReativar: number; fuso: string };
  canais: ("discord" | "telegram" | "whatsapp")[];
  clipping: { ativo: boolean; hora: number; feeds: { nome: string; url: string }[] };
};

export const CONFIG_PATH = process.env.SEM_PLANILHAS_CONFIG ?? "sem-planilhas.config.json";

export function lerConfig(path = CONFIG_PATH): Config {
  if (!existsSync(path)) throw new Error(`Não achei ${path}. Rode "sem-planilhas init" para criar a partir do exemplo.`);
  return JSON.parse(readFileSync(path, "utf8")) as Config;
}

/** Carrega o .env sem dependência (process.loadEnvFile existe no Node 21.7+). */
export function carregarEnv() {
  if (existsSync(".env")) process.loadEnvFile(".env");
}

/** O config da pesquisa: o geral, ou o geral estreitado por um ICP. */
export function configDoIcp(cfg: Config, id?: string | null): { cfg: Config; icp: Icp | null } {
  if (!id || id === "geral") return { cfg, icp: null };
  const icp = cfg.icps?.find((i) => i.id === id);
  if (!icp) throw new Error(`ICP "${id}" não existe. Disponíveis: ${(cfg.icps ?? []).map((i) => i.id).join(", ") || "nenhum"}`);
  return {
    icp,
    cfg: {
      ...cfg,
      negocio: {
        ...cfg.negocio,
        clienteIdeal: `${icp.clienteIdeal} (recorte "${icp.nome}" de: ${cfg.negocio.clienteIdeal})`,
        sinal: icp.sinal || cfg.negocio.sinal,
        fontes: icp.fontes?.length ? icp.fontes : cfg.negocio.fontes,
      },
      regua: { ...cfg.regua, convite: icp.convite || cfg.regua.convite },
      clipping: { ...cfg.clipping, feeds: icp.feeds?.length ? icp.feeds : cfg.clipping.feeds },
    },
  };
}

/** Pedido de pesquisa em texto, para qualquer IA seguir (MCP, skill, hyperresearch). */
export function briefDaPesquisa(geral: Config, id?: string | null): string {
  const { cfg, icp } = configDoIcp(geral, id);
  const n = cfg.negocio;
  return [
    `Pesquisa ${icp ? `do ICP "${icp.nome}"` : "geral"} para ${n.nome}.`,
    `O que vendemos: ${n.oferta}`,
    `Quem procurar: ${n.clienteIdeal}`,
    `Quem evitar: ${n.foraDoPerfil}`,
    n.sinal && `Sinal de que precisa agora: ${n.sinal}`,
    `Onde pesquisar: ${n.fontes.join("; ")}`,
    `Faixas: foco = ${cfg.faixas.foco}; radar = ${cfg.faixas.radar}.`,
    "Regra de prova: cada empresa precisa de um fato recente com data e o link exato da fonte. Não invente empresa, pessoa nem link.",
  ].filter(Boolean).join("\n");
}
