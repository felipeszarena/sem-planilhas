import type { DB, Prospect } from "./db.ts";

export type Acao = "abordei" | "qualificar" | "adiar" | "descartar" | "aceitou" | "respondeu" | "reenviei" | "semresposta";
export const ACOES: Acao[] = ["abordei", "qualificar", "adiar", "descartar", "aceitou", "respondeu", "reenviei", "semresposta"];
export const ROTULO: Record<Acao, string> = {
  abordei: "Abordei", qualificar: "Qualificar", adiar: "Adiar 1 dia", descartar: "Descartar",
  aceitou: "Aceitou o convite", respondeu: "Respondeu", reenviei: "Reenviei", semresposta: "Sem resposta",
};

/** Botões de cada momento (os mesmos em todos os canais). */
export const botoes = (reativacao: boolean, abordado = false): Acao[] =>
  reativacao ? ["reenviei", "respondeu", "aceitou", "semresposta"] : abordado ? ["aceitou", "respondeu"] : ["abordei", "qualificar", "adiar", "descartar"];

/** Aplica a ação no prospect, registra o toque e marca o último alerta. */
export function aplicar(db: DB, id: number, acao: Acao, agora = new Date()) {
  const iso = agora.toISOString();
  const set: Record<string, unknown> = {};
  if (acao === "abordei" || acao === "reenviei") Object.assign(set, { status: "abordado", ultimo_toque: iso });
  if (acao === "qualificar") set.status = "qualificado";
  if (acao === "adiar") set.adiado_ate = new Date(agora.getTime() + 864e5).toISOString();
  if (acao === "descartar" || acao === "semresposta") set.status = "descartado";
  if (acao === "respondeu") Object.assign(set, { status: "respondeu", ultimo_toque: iso });
  if (acao === "aceitou") set.ultimo_toque = iso;
  const campos = Object.keys(set);
  if (campos.length) db.prepare(`update prospects set ${campos.map((c) => `${c} = ?`).join(", ")} where id = ?`).run(...(Object.values(set) as string[]), id);
  db.prepare("insert into toques (prospect_id, tipo, resumo) values (?, ?, ?)").run(id, acao, ROTULO[acao]);
  db.prepare("update alertas set acao = ?, acao_em = ? where id = (select max(id) from alertas where prospect_id = ?)").run(acao, iso, id);
  return db.prepare("select * from prospects where id = ?").get(id) as Prospect | undefined;
}

/** Texto a copiar: o bloco "1." (abordagem) ou "2." (pós-aceite/reativação) da mensagem. */
export function trecho(mensagem: string | null, bloco: 1 | 2): string {
  const m = mensagem ?? "";
  const partes = m.split(/\n\s*\n(?=\d\.\s)/);
  const achado = partes.find((p) => p.trim().startsWith(`${bloco}.`)) ?? partes[0] ?? "";
  return achado.replace(/^\d\.[^\n]*\n/, "").trim();
}
