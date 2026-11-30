import { readFileSync, existsSync } from "node:fs";

export type Faixa = "foco" | "radar";
export type Config = {
  negocio: { nome: string; oferta: string; clienteIdeal: string; foraDoPerfil: string; fontes: string[]; idioma: string };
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
