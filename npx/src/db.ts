import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type Status = "identificado" | "qualificado" | "abordado" | "respondeu" | "reuniao" | "convertido" | "descartado";
export type Prospect = {
  id: number; criado_em: string; empresa: string; site: string | null; contato: string | null; cargo: string | null; linkedin: string | null;
  faixa: "foco" | "radar" | null; fit: number | null; gatilho: string | null; gatilho_url: string | null; fonte: string | null;
  mensagem: string | null; status: Status; ultimo_toque: string | null; alertado_em: string | null; adiado_ate: string | null; pesquisar_mais: number; icp: string | null;
};

export const DB_PATH = process.env.SEM_PLANILHAS_DB ?? "data/sem-planilhas.db";

/** SQLite embutido no Node: um arquivo, sem servidor. */
export function abrir(path = DB_PATH) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    create table if not exists prospects (
      id integer primary key, criado_em text not null default (datetime('now')),
      empresa text not null, site text, contato text, cargo text, linkedin text,
      faixa text, fit integer, gatilho text, gatilho_url text, fonte text, mensagem text,
      status text not null default 'identificado', ultimo_toque text, alertado_em text, adiado_ate text,
      pesquisar_mais integer not null default 0
    );
    create unique index if not exists prospects_site on prospects(lower(site)) where site is not null;
    create table if not exists toques (id integer primary key, criado_em text not null default (datetime('now')), prospect_id integer not null, tipo text not null, resumo text not null);
    create table if not exists alertas (id integer primary key, criado_em text not null default (datetime('now')), prospect_id integer not null, tipo text not null, canal text, acao text, acao_em text);
    create table if not exists execucoes (id integer primary key, criado_em text not null default (datetime('now')), tipo text not null, detalhe text);
    create table if not exists config (chave text primary key, valor text);
    create table if not exists dossies (id integer primary key, criado_em text not null default (datetime('now')), prospect_id integer, tipo text not null, titulo text not null, conteudo text not null, fontes text);
  `);
  // Colunas novas em bases antigas.
  const cols = new Set((db.prepare("pragma table_info(prospects)").all() as { name: string }[]).map((c) => c.name));
  if (!cols.has("icp")) db.exec("alter table prospects add column icp text");
  return db;
}
export type DB = ReturnType<typeof abrir>;
