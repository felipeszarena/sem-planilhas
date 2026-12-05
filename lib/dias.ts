/**
 * Cópia do sistema de origem, sem alterações — ver
 * (regras puras, cópia em um sentido só).
 *
 * Datas de negócio (prazo, fechamento, vencimento, renovação) contadas em
 * dias de calendário no fuso de quem usa, sem horário. Puro, sem imports:
 * roda nos testes com `node --test`.
 */

const DIA_MS = 864e5;

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "AAAA-MM-DD" do instante, no fuso local. */
export function diaLocal(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Data de negócio a partir do que o banco devolve: "AAAA-MM-DD" fica como
 * está; timestamp completo vira o dia local dele. Inválido ou vazio = null.
 */
export function paraDia(v: string | null | undefined): string | null {
  if (!v) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const ms = new Date(v).getTime();
  return Number.isFinite(ms) ? diaLocal(ms) : null;
}

const utc = (dia: string) => Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8, 10)));

/** Dias de `de` até `ate` (negativo = `ate` já passou). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((utc(ate) - utc(de)) / DIA_MS);
}

/** Dias de hoje até a data (negativo = venceu há N dias); null sem data. */
export function diasAte(data: string | null | undefined, agora: number): number | null {
  const dia = paraDia(data);
  return dia ? diasEntre(diaLocal(agora), dia) : null;
}

/** "AAAA-MM" de um dia. */
export const mesDoDia = (dia: string) => dia.slice(0, 7);

/** Rótulo curto do mês: "2026-11" → "nov 2026". */
export function rotuloMes(mes: string): string {
  return `${MESES[Number(mes.slice(5, 7)) - 1] ?? mes} ${mes.slice(0, 4)}`;
}

/** Mês seguinte: "2026-12" → "2027-01". */
export function somaMeses(mes: string, n: number): string {
  const total = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1 + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Mesmo dia N meses depois (31/jan + 1 mês = 28 ou 29/fev). */
export function somaMesesAoDia(dia: string, n: number): string {
  const mes = somaMeses(mesDoDia(dia), n);
  const ultimo = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
  return `${mes}-${String(Math.min(Number(dia.slice(8, 10)), ultimo)).padStart(2, "0")}`;
}

/** Data válida no formato do banco (AAAA-MM-DD). */
export function diaValido(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** "23 nov" a partir de "AAAA-MM-DD". */
export function diaCurto(dia: string | null | undefined): string {
  const d = paraDia(dia);
  if (!d) return "";
  return `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1]}`;
}

/** Prazo legível: "hoje", "amanhã", "em 3 dias", "venceu ontem", "venceu há 4 dias". */
export function prazoRelativo(dias: number): string {
  if (dias === 0) return "hoje";
  if (dias === 1) return "amanhã";
  if (dias > 1) return `em ${dias} dias`;
  if (dias === -1) return "venceu ontem";
  return `venceu há ${-dias} dias`;
}
