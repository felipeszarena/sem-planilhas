import { lerIcps, type Icp } from "./icp.ts";
export type { Icp };

/**
 * Prospecção: cliente ideal, fila do dia e o caminho até virar lead.
 * Regras puras, sem I/O; `now` sempre por parâmetro.
 */
const DIA = 864e5;
export const DIAS_PARA_RETOMAR = 3;

export const PERGUNTAS = [
  { id: "vende", pergunta: "O que você vende, e o que muda para quem compra?", vira: "O que você vende" },
  { id: "bom", pergunta: "Conte de um cliente que deu muito certo. Quem era e o que estava acontecendo com ele?", vira: "Quem procurar" },
  { id: "ruim", pergunta: "E um que não deu certo?", vira: "Quem evitar" },
  { id: "sinal", pergunta: "O que acontece numa empresa logo antes de ela precisar de você?", vira: "Sinal para ficar de olho" },
  { id: "onde", pergunta: "Onde você ficaria sabendo disso?", vira: "Onde pesquisar" },
] as const;
export type ChavePerfil = (typeof PERGUNTAS)[number]["id"];
export type Perfil = Record<ChavePerfil, string> & { abertura: string };
export const ABERTURA_PADRAO = "Oi, {nome}! Vi que a {empresa} {fato}. Como vocês estão lidando com isso?";

export const IAS = ["Claude", "Codex", "Gemini CLI", "GitHub Copilot", "OpenCode", "Chave de API"];
export const CANAIS = ["Discord", "Telegram"];
export type ProvedorIA = "anthropic" | "openai" | "openrouter" | "gemini";
export const PROVEDORES: { id: ProvedorIA; nome: string; modelo: string; chaveEm: string }[] = [
  { id: "anthropic", nome: "Anthropic (Claude)", modelo: "claude-opus-5-5", chaveEm: "https://platform.claude.com/settings/keys" },
  { id: "openai", nome: "OpenAI", modelo: "gpt-5-mini", chaveEm: "https://platform.openai.com/api-keys" },
  { id: "openrouter", nome: "OpenRouter (vários modelos)", modelo: "openrouter/auto", chaveEm: "https://openrouter.ai/keys" },
  { id: "gemini", nome: "Google Gemini", modelo: "gemini-2.5-flash", chaveEm: "https://aistudio.google.com/apikey" },
];

/** Resultado da última pesquisa, para a tela de Conexões e a Prospecção. */
export interface UltimaPesquisa { em: string; icp: string | null; novas: number; lidas: number; erro: string | null; origem: "manual" | "agendada" }

export interface ProspeccaoConfig {
  perfil: Perfil | null;
  /** Chave de API da pessoa (cifrada em lib/cofre). Nunca vai para o navegador. */
  api?: { provedor: ProvedorIA; modelo: string; chave: string; final: string } | null;
  /** Hash do token do endereço MCP (o token aparece uma vez). */
  mcp?: { hash: string; criado_em: string; usado_em?: string | null } | null;
  /** Pesquisa geral automática uma vez por dia (pela chave de API). */
  automatica?: boolean;
  ultima?: UltimaPesquisa | null;
  /** Pesquisas agendadas (lib/rotinas). */
  rotinas?: unknown;
  /** Rotina → último dia (AAAA-MM-DD) em que rodou. */
  rodadas?: Record<string, string>;
  /** Rotina → quando rodou pela última vez (ISO). */
  rodou_em?: Record<string, string>;
  /** Alerta de abordagem (lib/rotinas) e o que já foi enviado. */
  alerta?: unknown;
  alerta_estado?: { ultimo?: string | null; retomada?: string | null; enviados?: Record<string, string>; erro?: string | null };
  /** Canais de alerta. Segredos cifrados (lib/cofre). */
  canais?: {
    discord?: { webhook: string; final: string } | null;
    telegram?: { token: string; bot: string; segredo: string; chat_id?: number | null; vinculo: string } | null;
  };
  /** Última vez que o agendador chamou /api/cron/rotinas. */
  agendador_em?: string | null;
  /** API v1 e webhooks de saída (lib/integracoes). */
  integracoes?: unknown;
  fuso?: string;
  /** Meta do dia: empresas para pesquisar e abordar (lib/meta). */
  meta?: number;
  /** Resumo diário por e-mail (lib/resumo) e o dia do último envio. */
  resumo?: unknown;
  resumo_em?: string | null;
  /** Recortes do cliente ideal para pesquisas específicas (lib/icp). */
  icps?: Icp[];
  ia: string | null;
  canal: string | null;
  pesquisa_em: string | null;
}
export const CONFIG_VAZIA: ProspeccaoConfig = { perfil: null, icps: [], ia: null, canal: null, pesquisa_em: null };

export type StatusProspect = "fila" | "abordada" | "respondeu" | "lead" | "encerrada";
export const STATUS_PROSPECT: Record<StatusProspect, string> = { fila: "Na fila", abordada: "Abordada", respondeu: "Respondeu", lead: "Virou lead", encerrada: "Encerrada" };
export interface Prospect {
  id: string;
  created_at: string;
  empresa: string;
  contato: string | null;
  cargo: string | null;
  /** O fato que justifica a conversa, escrito para completar "Vi que a empresa…". */
  fato: string;
  fato_em: string | null;
  fonte: string;
  fonte_url: string | null;
  combina: string;
  nota: number;
  status: StatusProspect;
  qualificada: boolean;
  adiada_ate: string | null;
  ultimo_toque: string | null;
  retomadas: number;
  motivo: string | null;
  lead_id: string | null;
  /** Estado antes da última ação, para desfazer. */
  anterior: EstadoProspect | null;
  email: string | null;
  linkedin: string | null;
  site: string | null;
  /** Notas e ações, da mais antiga para a mais recente. */
  notas: NotaProspect[];
  /** ICP da pesquisa que trouxe a empresa (null = pesquisa geral ou à mão). */
  icp: string | null;
  /** Pergunta da primeira mensagem, escrita para aquela pessoa (entra depois do fato). */
  pergunta?: string | null;
  /** Próxima pergunta, para usar se a pessoa responder. */
  segunda_pergunta?: string | null;
  /** O que a fonte diz, em 2 ou 3 frases, sem deduzir ordem, causa ou mudança. */
  resumo?: string | null;
}
export interface NotaProspect { em: string; texto: string; tipo: "nota" | "acao" }
export type EstadoProspect = Pick<Prospect, "status" | "qualificada" | "adiada_ate" | "ultimo_toque" | "retomadas" | "motivo">;
export type NovoProspect = Omit<Prospect, "id" | "created_at">;

export const MOTIVOS = ["Porte errado", "Setor errado", "Não é o momento", "Já conheço", "Outro"];
export type Acao = "abordei" | "qualificar" | "adiar" | "descartar" | "respondeu" | "reenviei" | "encerrar";
export const ACOES: Acao[] = ["abordei", "qualificar", "adiar", "descartar", "respondeu", "reenviei", "encerrar"];

const passou = (iso: string | null, now: number, dias: number) => Boolean(iso && now - Date.parse(iso) >= dias * DIA);

/** Prontas para abordar: qualificadas primeiro, depois maior nota, depois mais antigas. */
export const filaDoDia = (ps: Prospect[], now: number) =>
  ps
    .filter((p) => p.status === "fila" && !(p.adiada_ate && Date.parse(p.adiada_ate) > now))
    .sort((a, b) => Number(b.qualificada) - Number(a.qualificada) || b.nota - a.nota || a.created_at.localeCompare(b.created_at));
/** Sem resposta no prazo: volta uma vez só. */
export const paraRetomar = (ps: Prospect[], now: number) => ps.filter((p) => p.status === "abordada" && p.retomadas === 0 && passou(p.ultimo_toque, now, DIAS_PARA_RETOMAR));
export const aguardando = (ps: Prospect[], now: number) => { const r = new Set(paraRetomar(ps, now)); return ps.filter((p) => p.status === "abordada" && !r.has(p)); };

const PERMITIDAS: Record<StatusProspect, Acao[]> = { fila: ["abordei", "qualificar", "adiar", "descartar"], abordada: ["respondeu", "reenviei", "encerrar"], respondeu: ["encerrar"], lead: [], encerrada: [] };

/** O que muda no prospect; null quando a ação não vale no estado atual (clique repetido, outra aba). */
export function aplicarAcao(p: Prospect, acao: Acao, now: number, motivo: string | null = null): Partial<Prospect> | null {
  if (!PERMITIDAS[p.status].includes(acao)) return null;
  const agora = new Date(now).toISOString();
  const { status, qualificada, adiada_ate, ultimo_toque, retomadas, motivo: m } = p;
  const base = { anterior: { status, qualificada, adiada_ate, ultimo_toque, retomadas, motivo: m } };
  switch (acao) {
    case "abordei": return { ...base, status: "abordada", ultimo_toque: agora };
    case "qualificar": return { ...base, qualificada: true };
    case "adiar": return { ...base, adiada_ate: new Date(now + DIA).toISOString() };
    case "descartar": return { ...base, status: "encerrada", motivo: motivo && MOTIVOS.includes(motivo) ? motivo : "Outro" };
    case "respondeu": return { ...base, status: "respondeu", ultimo_toque: agora };
    case "reenviei": return { ...base, retomadas: retomadas + 1, ultimo_toque: agora };
    case "encerrar": return { ...base, status: "encerrada", motivo: "Sem continuidade" };
  }
}

/** Primeira mensagem: a abertura com {nome}, {empresa}, {fato} e {pergunta}. Sem {pergunta} no texto, a pergunta da empresa entra no fim. */
export const mensagem = (p: Pick<Prospect, "contato" | "empresa" | "fato"> & { pergunta?: string | null }, abertura: string) => {
  const pergunta = p.pergunta?.trim() ?? "";
  const v: Record<string, string> = { nome: p.contato?.split(" ")[0] ?? "tudo bem", empresa: p.empresa, fato: p.fato, pergunta };
  // Com pergunta própria, a abertura padrão troca a pergunta genérica pela dela: uma pergunta só.
  const base = pergunta && (!abertura.trim() || abertura.trim() === ABERTURA_PADRAO) ? "Oi, {nome}! Vi que a {empresa} {fato}. {pergunta}" : abertura.trim() || ABERTURA_PADRAO;
  const texto = base.replace(/\{(nome|empresa|fato|pergunta)\}/g, (_, k: string) => v[k]).trim();
  return pergunta && !base.includes("{pergunta}") ? `${texto}\n\n${pergunta}` : texto;
};

/** Respostas vindas do formulário ou do site: só campos conhecidos, com limite. */
export function lerPerfil(raw: unknown): Perfil {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const t = (k: string) => (typeof r[k] === "string" ? (r[k] as string).trim().slice(0, 600) : "");
  return { vende: t("vende"), bom: t("bom"), ruim: t("ruim"), sinal: t("sinal"), onde: t("onde"), abertura: t("abertura") || ABERTURA_PADRAO };
}
/**
 * Lê um arquivo de perfil: o formato do app ({ vende, bom, ruim, sinal, onde, abertura },
 * solto ou em { perfil }) ou o sem-planilhas.config.json do npx/MCP ({ negocio, regua… }).
 * Devolve null quando não reconhece nenhum dos dois.
 */
type ArquivoPerfil = Record<string, unknown> & {
  perfil?: unknown;
  negocio?: { oferta?: string; clienteIdeal?: string; foraDoPerfil?: string; sinal?: string; fontes?: unknown };
  faixas?: { foco?: string; radar?: string };
  regua?: { convite?: unknown };
  voce?: { nome?: string; frase?: string };
};
export function perfilDeArquivo(raw: unknown): Perfil | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as ArquivoPerfil;
  if (r.perfil && typeof r.perfil === "object") return perfilDeArquivo(r.perfil);
  if (PERGUNTAS.some((q) => typeof r[q.id] === "string" && (r[q.id] as string).trim())) return lerPerfil(r);
  const n = r.negocio;
  if (!n || typeof n !== "object") return null;
  const lista = (x: unknown) => (Array.isArray(x) ? x.filter((v) => typeof v === "string").join(". ") : typeof x === "string" ? x : "");
  // O config do npx usa {gatilho} ("Vi {gatilho}"); o app usa "Vi que a {empresa} {fato}".
  const convite = typeof r.regua?.convite === "string" ? r.regua.convite.replace(/\bVi \{gatilho\}/, "Vi que a {empresa} {fato}").replace(/\{gatilho\}/g, "{fato}").replace(/\{(seu_nome|sua_frase|pergunta)\}/g, (_: string, k: string) => (k === "seu_nome" ? r.voce?.nome ?? "" : k === "sua_frase" ? r.voce?.frase ?? "" : "")) : "";
  return lerPerfil({
    vende: n.oferta,
    bom: [n.clienteIdeal, r.faixas?.foco && `Foco: ${r.faixas.foco}`].filter(Boolean).join(" "),
    ruim: [n.foraDoPerfil, r.faixas?.radar && `Radar (contato leve): ${r.faixas.radar}`].filter(Boolean).join(" "),
    sinal: typeof n.sinal === "string" ? n.sinal : "",
    onde: lista(n.fontes),
    abertura: convite,
  });
}

/** JSON de um arquivo: o próprio .json, ou um .md (ex.: doc exportado de outro sistema) com o JSON num bloco de código. */
export function jsonDoArquivo(texto: string): unknown {
  const tentar = (t: string): unknown => { try { return JSON.parse(t); } catch { return null; } };
  const direto = tentar(texto.replace(/^\uFEFF/, ""));
  if (direto) return direto;
  for (const m of texto.replace(/\r/g, "").matchAll(/^```[a-z]*\n([\s\S]*?)\n```/gm)) {
    const j = tentar(m[1]);
    if (perfilDeArquivo(j)) return j;
  }
  return null;
}

/** ICPs que vierem no arquivo (em { icps } ou { perfil: { icps } }). */
export function icpsDeArquivo(raw: unknown): Icp[] {
  const r = (raw && typeof raw === "object" ? raw : {}) as { icps?: unknown; perfil?: { icps?: unknown } };
  return lerIcps(r.icps ?? r.perfil?.icps);
}

/** Demo: empresas fictícias de um ICP, sem repetir nomes da base. */
const NOMES_DEMO = ["Pixel Provisório", "Nuvem Imaginária", "Jogo Hipotético", "Loja Simulada", "Banco Inventado", "Saúde Amostra", "Rota Exemplo", "Escola Fictícia", "Agência Modelo", "Fábrica Teste", "Estúdio Rascunho", "Rede Demonstração"];
const FATOS_DEMO = ["lançou a primeira versão do produto", "entrou num programa de aceleração", "anunciou uma rodada pré-seed", "ganhou um edital", "abriu vagas para o time de produto"];
export function exemplosDoIcp(now: number, icp: Icp, ja: Set<string>): NovoProspect[] {
  let h = 0;
  for (const c of icp.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: NOMES_DEMO.length }, (_, i) => NOMES_DEMO[(h + i * 5) % NOMES_DEMO.length])
    .filter((empresa, i, xs) => !ja.has(empresa) && xs.indexOf(empresa) === i)
    .slice(0, 3)
    .map((empresa, i) => ({ ...exemplos(now)[i], empresa, contato: ["Ana Exemplo", "Davi Teste", "Iara Amostra"][i], fato: FATOS_DEMO[(h + i) % FATOS_DEMO.length], fonte: "Notícia de exemplo", combina: `Bate com o ICP “${icp.nome}”`, nota: 88 - i * 7, icp: icp.id }));
}

/** Falta responder? Quem evitar é opcional: quem está começando pode não ter caso ruim. */
export const faltaNoPerfil = (p: Perfil) => PERGUNTAS.filter((q) => q.id !== "ruim" && !p[q.id]).map((q) => q.id);

/** Empresas fictícias do modo demo. Não são resultado de pesquisa. */
export function exemplos(now: number): NovoProspect[] {
  const d = (n: number) => new Date(now - n * DIA).toISOString();
  const x = (empresa: string, contato: string, cargo: string, fato: string, dias: number, fonte: string, nota: number, combina: string): NovoProspect => ({ empresa, contato, cargo, fato, fato_em: d(dias), fonte, fonte_url: null, combina, nota, status: "fila", qualificada: false, adiada_ate: null, ultimo_toque: null, retomadas: 0, motivo: null, lead_id: null, anterior: null, email: null, linkedin: null, site: null, notas: [], icp: null });
  return [
    x("Casa Inventada", "Marina Exemplo", "Sócia", "anunciou a segunda unidade", 4, "Jornal local", 92, "Está crescendo e o time ainda é pequeno"),
    x("Studio Modelo", "Caio Teste", "Fundador", "abriu a primeira vaga de vendas", 6, "Página de vagas", 86, "Vai estruturar o comercial agora"),
    x("Escola Protótipo", "Lia Amostra", "Diretora", "lançou um curso novo", 9, "Publicação da escola", 78, "Vende direto e decide rápido"),
    x("Café Fictício", "Rui Demo", "Dono", "começou a vender pela internet", 12, "Site da empresa", 71, "Operação nova, sem processo definido"),
    x("Clínica Simulada", "Bia Modelo", "Administradora", "mudou para um espaço maior", 15, "Redes sociais", 64, "Momento de mudança, porte parecido"),
  ];
}

export const CAMPOS_PROSPECT = ["empresa", "contato", "cargo", "fato", "fonte", "fonte_url", "combina", "email", "linkedin", "site", "pergunta", "segunda_pergunta", "resumo"] as const;
/** Edição da ficha: só campos conhecidos. Empresa e motivo não ficam vazios; link só http(s). */
export function lerEdicao(raw: unknown): Partial<Prospect> | { erro: string } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Record<string, string | null> = {};
  for (const k of CAMPOS_PROSPECT) {
    if (!(k in r)) continue;
    let v = typeof r[k] === "string" ? (r[k] as string).trim().slice(0, k === "resumo" ? 800 : 500) : "";
    if (!v && (k === "empresa" || k === "fato")) return { erro: k === "empresa" ? "A empresa precisa de um nome." : "Diga o motivo da conversa." };
    if (v && (k === "fonte_url" || k === "linkedin" || k === "site")) {
      if (!/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(v)) v = `https://${v}`;
      try { if (!/^https?:$/.test(new URL(v).protocol)) throw 0; } catch { return { erro: "Confira o link." }; }
    }
    out[k] = v || (k === "fonte" || k === "combina" ? "" : null);
  }
  return out as Partial<Prospect>;
}
/** Mudança de etapa pelo quadro ou menu, sem passar pelos botões do dia. */
export function mudarStatus(p: Prospect, para: StatusProspect, now: number): Partial<Prospect> | null {
  if (p.status === para || p.status === "lead" || para === "lead") return null;
  const { status, qualificada, adiada_ate, ultimo_toque, retomadas, motivo } = p;
  return { status: para, anterior: { status, qualificada, adiada_ate, ultimo_toque, retomadas, motivo }, adiada_ate: null, motivo: para === "encerrada" ? (motivo ?? "Outro") : null, ...(para === "abordada" ? { ultimo_toque: new Date(now).toISOString(), retomadas: 0 } : {}) };
}
