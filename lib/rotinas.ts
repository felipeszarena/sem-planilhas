/**
 * Rotinas: pesquisas agendadas (pela chave de API no servidor, ou pela IA da
 * pessoa na máquina dela) e o alerta de abordagem (a fila do dia, aos poucos,
 * no Discord ou no Telegram). Regras puras: `agora` sempre por parâmetro.
 */
import { GERAL } from "./icp.ts";
import { filaDoDia, mensagem, paraRetomar, type Prospect } from "./prospeccao.ts";

export type Executor = "api" | "maquina";
export interface RotinaPesquisa {
  id: string;
  /** GERAL ou o id de um ICP. */
  icp: string;
  /** Dias da semana (0 = domingo). */
  dias: number[];
  hora: number;
  quantas: number;
  executor: Executor;
  ativa: boolean;
  /** Quando a rotina foi criada (ISO). Criada depois da hora de hoje, só conta a partir de amanhã. */
  criada_em?: string;
}

export interface AlertaConfig {
  ativo: boolean;
  canal: "discord" | "telegram" | null;
  inicio: number;
  fim: number;
  intervaloMin: number;
  porAlerta: number;
  /** Hora em que os sem resposta voltam para retomar. */
  horaRetomada: number;
  dias: number[];
}

export const DIAS_UTEIS = [1, 2, 3, 4, 5];
export const ALERTA_PADRAO: AlertaConfig = { ativo: false, canal: null, inicio: 8, fim: 20, intervaloMin: 20, porAlerta: 2, horaRetomada: 9, dias: DIAS_UTEIS };
export const MAX_ROTINAS = 10;
export const FUSO_PADRAO = "America/Sao_Paulo";

const int = (v: unknown, min: number, max: number, padrao: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : padrao;
};
const dias = (v: unknown, padrao: number[]) => {
  const d = Array.isArray(v) ? [...new Set(v.map(Number).filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort() : [];
  return d.length ? d : padrao;
};

export function lerRotinas(raw: unknown): RotinaPesquisa[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>();
  return raw.flatMap((r: Record<string, unknown> | null) => {
    if (!r || typeof r !== "object") return [];
    let id = typeof r.id === "string" && /^[\w-]{1,40}$/.test(r.id) ? r.id : `r${ids.size + 1}`;
    while (ids.has(id)) id += "x";
    ids.add(id);
    return [{
      id,
      icp: typeof r.icp === "string" && r.icp ? r.icp.slice(0, 40) : GERAL,
      dias: dias(r.dias, DIAS_UTEIS),
      hora: int(r.hora, 0, 23, 6),
      quantas: int(r.quantas, 1, 100, 20),
      executor: r.executor === "maquina" ? "maquina" : "api",
      ativa: r.ativa !== false,
      ...(typeof r.criada_em === "string" && !Number.isNaN(Date.parse(r.criada_em)) ? { criada_em: r.criada_em } : {}),
    } satisfies RotinaPesquisa];
  }).slice(0, MAX_ROTINAS);
}

export function lerAlerta(raw: unknown): AlertaConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const inicio = int(r.inicio, 0, 23, ALERTA_PADRAO.inicio);
  return {
    ativo: r.ativo === true,
    canal: r.canal === "discord" || r.canal === "telegram" ? r.canal : null,
    inicio,
    fim: Math.max(inicio + 1, int(r.fim, 1, 24, ALERTA_PADRAO.fim)),
    intervaloMin: int(r.intervaloMin, 10, 240, ALERTA_PADRAO.intervaloMin),
    porAlerta: int(r.porAlerta, 1, 5, ALERTA_PADRAO.porAlerta),
    horaRetomada: int(r.horaRetomada, 0, 23, ALERTA_PADRAO.horaRetomada),
    dias: dias(r.dias, DIAS_UTEIS),
  };
}

/** Dia da semana, hora e data (AAAA-MM-DD) no fuso da pessoa. */
export function relogio(agora: number, fuso = FUSO_PADRAO) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" }).formatToParts(new Date(agora)).map((x) => [x.type, x.value]));
  return { dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), hora: Number(p.hour), data: `${p.year}-${p.month}-${p.day}` };
}

/**
 * Rotinas da chave de API que devem rodar agora: ativas, no dia, na hora ou
 * depois dela e ainda não rodadas hoje. "Depois" cobre um agendador que só
 * chama uma vez por dia ou que atrasou.
 */
export function rotinasDevidas(rotinas: RotinaPesquisa[], rodadas: Record<string, string>, agora: number, fuso = FUSO_PADRAO): RotinaPesquisa[] {
  const { dia, hora, data } = relogio(agora, fuso);
  return rotinas.filter((r) => r.ativa && r.executor === "api" && r.dias.includes(dia) && hora >= r.hora && rodadas[r.id] !== data);
}

/** Quanto esperar o sinal de uma rotina da máquina antes de chamá-la de atrasada. */
export const ESPERA_MAQUINA_H = 2;

export type SituacaoRotina =
  | { tipo: "inativa" }
  | { tipo: "hoje-nao" }
  | { tipo: "agendada"; hora: number }
  | { tipo: "aguardando"; ate: number }
  | { tipo: "rodou"; em: string | null }
  | { tipo: "atrasada"; desde: number }
  | { tipo: "amanha"; hora: number };

/**
 * Como está a rotina hoje. Para as da máquina, o sinal é o concluir_rotina da
 * IA; sem ele até a hora marcada + 2 h, está atrasada. As da API rodam aqui
 * mesmo: "rodou" assim que o agendador marca o dia.
 */
export function situacaoDaRotina(r: RotinaPesquisa, rodadas: Record<string, string>, rodouEm: Record<string, string>, agora: number, fuso = FUSO_PADRAO): SituacaoRotina {
  if (!r.ativa) return { tipo: "inativa" };
  const { dia, hora, data } = relogio(agora, fuso);
  if (rodadas[r.id] === data) return { tipo: "rodou", em: rodouEm[r.id] ?? null };
  if (!r.dias.includes(dia)) return { tipo: "hoje-nao" };
  if (hora < r.hora) return { tipo: "agendada", hora: r.hora };
  // Criada hoje depois da hora marcada: hoje não havia o que rodar, começa amanhã.
  if (r.criada_em) {
    const c = relogio(Date.parse(r.criada_em), fuso);
    if (c.data === data && c.hora >= r.hora && r.executor === "maquina") return { tipo: "amanha", hora: r.hora };
  }
  if (r.executor === "maquina" && hora >= r.hora + ESPERA_MAQUINA_H) return { tipo: "atrasada", desde: r.hora };
  return { tipo: "aguardando", ate: r.executor === "maquina" ? Math.min(23, r.hora + ESPERA_MAQUINA_H) : r.hora };
}

/** Rotinas da máquina atrasadas hoje que ainda não geraram aviso. */
export function atrasadasParaAvisar(rotinas: RotinaPesquisa[], rodadas: Record<string, string>, agora: number, fuso = FUSO_PADRAO): RotinaPesquisa[] {
  const { data } = relogio(agora, fuso);
  return rotinas.filter((r) => r.executor === "maquina" && situacaoDaRotina(r, rodadas, {}, agora, fuso).tipo === "atrasada" && rodadas[`aviso:${r.id}`] !== data);
}

/** Fusos oferecidos na tela (o salvo aparece mesmo se não estiver aqui). */
export const FUSOS = [
  ["America/Sao_Paulo", "Brasília (São Paulo, Rio, BH, Sul)"],
  ["America/Manaus", "Manaus (AM, RR, RO, MT, MS)"],
  ["America/Belem", "Belém e Nordeste sem horário de verão"],
  ["America/Noronha", "Fernando de Noronha"],
  ["America/Rio_Branco", "Acre"],
  ["Europe/Lisbon", "Lisboa"],
  ["America/Argentina/Buenos_Aires", "Buenos Aires"],
  ["America/Santiago", "Santiago"],
  ["America/Bogota", "Bogotá"],
  ["America/Mexico_City", "Cidade do México"],
  ["America/New_York", "Nova York"],
] as const;

export const fusoValido = (f: unknown): f is string => {
  if (typeof f !== "string" || !f) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: f });
    return true;
  } catch {
    return false;
  }
};

export interface EstadoAlerta {
  /** Último envio de abordagem (ISO). */
  ultimo?: string | null;
  /** Dia (AAAA-MM-DD) da última retomada. */
  retomada?: string | null;
  /** Empresa → quando foi alertada (ISO), para não repetir. */
  enviados?: Record<string, string>;
}

const REPETIR_APOS_MS = 3 * 36e5;

/** É hora de alertar? E quem vai no alerta. */
/** `limite`: quantas ainda cabem na meta do dia (lib/meta). */
export function planoDoAlerta(cfg: AlertaConfig, estado: EstadoAlerta, prospects: Prospect[], agora: number, fuso = FUSO_PADRAO, limite = Infinity): { abordar: Prospect[]; retomar: Prospect[] } {
  const vazio = { abordar: [], retomar: [] };
  if (!cfg.ativo || !cfg.canal) return vazio;
  const { dia, hora, data } = relogio(agora, fuso);
  if (!cfg.dias.includes(dia)) return vazio;
  const enviados = estado.enviados ?? {};
  const recente = (p: Prospect) => enviados[p.id] && agora - Date.parse(enviados[p.id]) < REPETIR_APOS_MS;
  const naJanela = hora >= cfg.inicio && hora < cfg.fim;
  const passou = !estado.ultimo || agora - Date.parse(estado.ultimo) >= cfg.intervaloMin * 60_000 - 30_000;
  return {
    abordar: naJanela && passou ? filaDoDia(prospects, agora).filter((p) => !recente(p)).slice(0, Math.max(0, Math.min(cfg.porAlerta, limite))) : [],
    retomar: hora >= cfg.horaRetomada && naJanela && estado.retomada !== data ? paraRetomar(prospects, agora).slice(0, 15) : [],
  };
}

/** Estado depois de enviar: marca quem foi e esquece envios de mais de 3 dias. */
export function registrarEnvio(estado: EstadoAlerta, ids: string[], agora: number, retomou: boolean, fuso = FUSO_PADRAO): EstadoAlerta {
  const iso = new Date(agora).toISOString();
  const enviados = Object.fromEntries(Object.entries(estado.enviados ?? {}).filter(([, t]) => agora - Date.parse(t) < 3 * 864e5));
  for (const id of ids) enviados[id] = iso;
  return { ultimo: ids.length && !retomou ? iso : (estado.ultimo ?? null), retomada: retomou ? relogio(agora, fuso).data : (estado.retomada ?? null), enviados };
}

/** Ações que o alerta oferece em cada caso. */
export const ACOES_ALERTA = { abordar: ["abordei", "qualificar", "adiar", "descartar"], retomar: ["reenviei", "respondeu", "encerrar"] } as const;
export const ROTULO_ACAO: Record<string, string> = { abordei: "Abordei", qualificar: "Prioridade", adiar: "Adiar", descartar: "Descartar", reenviei: "Reenviei", respondeu: "Respondeu", encerrar: "Encerrar" };

export interface Cartao { titulo: string; linhas: string[]; mensagem: string; link: string | null }

/** O conteúdo do alerta, igual para Discord e Telegram. */
export function cartao(p: Prospect, abertura: string, retomada: boolean): Cartao {
  const texto = retomada ? `Oi, ${p.contato?.split(" ")[0] ?? "tudo bem"}! Voltando aqui: ainda faz sentido conversar sobre isso? Se não for o momento, sem problema.` : mensagem(p, abertura);
  return {
    titulo: `${retomada ? "Retomar" : "Abordar"}: ${p.empresa}`,
    linhas: [
      [p.contato, p.cargo].filter(Boolean).join(", ") || "Contato a descobrir",
      `Por que agora: a empresa ${p.fato}`,
      p.combina ? `Combina: ${p.combina}` : "",
      `Nota ${p.nota} de 100`,
    ].filter(Boolean),
    mensagem: texto,
    link: p.fonte_url,
  };
}

/** O pedido que a rotina da máquina faz à IA da pessoa (Claude Code ou Codex). */
export function pedidoDaRotina(icp: string, quantas: number, rotina?: string): string {
  const qual = icp === GERAL ? "geral" : `do ICP ${icp}`;
  return `Use o MCP sem-planilhas. Faça a pesquisa ${qual} de hoje:
1. Chame brief_da_pesquisa${icp === GERAL ? "" : ` com icp "${icp}"`} e listar_empresas para não repetir ninguém.
2. Pesquise na web empresas que combinam com o brief e têm um fato recente (últimos 90 dias), com o link exato da fonte.
3. Para cada uma, chame adicionar_empresa${icp === GERAL ? "" : ` com icp "${icp}"`}. Nunca invente empresa, pessoa, cargo nem link: sem fonte, não grave.
4. Pare em ${quantas} empresas novas, quando o brief disser que a meta do dia já foi batida (faltam_hoje = 0) ou quando não houver mais nada com prova. No fim, chame concluir_rotina com quantas gravou${rotina ? ` e rotina "${rotina}"` : ""}.`;
}
