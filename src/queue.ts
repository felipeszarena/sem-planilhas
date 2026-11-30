import type { Prospect } from "./db.ts";

/**
 * Fila de abordagem e reativação. Puro e testável.
 * Ordem: qualificados primeiro, foco antes de radar, maior fit, mais antigo.
 */
const REPETIR_APOS_H = 2;
const horas = (iso: string | null, agora: number) => (iso ? (agora - Date.parse(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z")) / 36e5 : Infinity);
const adiado = (p: Prospect, agora: number) => Boolean(p.adiado_ate && Date.parse(p.adiado_ate) > agora);

export function filaAbordagem(ps: Prospect[], agora = Date.now()): Prospect[] {
  return ps
    .filter((p) => (p.status === "identificado" || p.status === "qualificado") && !p.pesquisar_mais && p.mensagem)
    .filter((p) => !adiado(p, agora) && horas(p.alertado_em, agora) >= REPETIR_APOS_H)
    .sort((a, b) =>
      Number(b.status === "qualificado") - Number(a.status === "qualificado") ||
      (a.faixa === "foco" ? 0 : 1) - (b.faixa === "foco" ? 0 : 1) ||
      (b.fit ?? 0) - (a.fit ?? 0) ||
      a.id - b.id,
    );
}

export function filaReativacao(ps: Prospect[], dias: number, agora = Date.now()): Prospect[] {
  return ps.filter((p) => p.status === "abordado" && !adiado(p, agora) && horas(p.ultimo_toque, agora) >= dias * 24 && horas(p.alertado_em, agora) >= 20);
}

/** Hora e minuto num fuso (Intl, sem dependência). */
export function relogio(agora: number, fuso: string) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: fuso, hour: "2-digit", minute: "2-digit", hour12: false }).format(agora).split(":").map(Number);
  return { hora: h % 24, minuto: m };
}

/** O que o agendador deve fazer agora (chamado a cada minuto). */
export function oQueFazer(agora: number, r: { inicio: number; fim: number; intervaloMin: number; horaReativacao: number; fuso: string }, ultimo: { abordagem?: number; reativacao?: string }) {
  const { hora } = relogio(agora, r.fuso);
  const naJanela = hora >= r.inicio && hora < r.fim;
  const passou = !ultimo.abordagem || agora - ultimo.abordagem >= r.intervaloMin * 6e4 - 30e3;
  const hoje = new Date(agora).toLocaleDateString("en-CA", { timeZone: r.fuso });
  return {
    abordar: naJanela && passou,
    reativar: hora === r.horaReativacao && ultimo.reativacao !== hoje,
    hoje,
  };
}

/** Preenche a régua: {nome}, {gatilho}, {seu_nome}, {sua_frase}, {pergunta}, {empresa}. */
export function preencher(modelo: string, v: Record<string, string | null | undefined>): string {
  return modelo.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m).replace(/\s+/g, " ").trim();
}
