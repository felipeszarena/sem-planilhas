/**
 * Funil configurável: o tipo escolhido traz as fases prontas e a pessoa
 * renomeia, reordena, cria e apaga. "ganho" e "perdido" são fixos (só mudam
 * de nome), porque contrato, recebimento e clientes dependem deles.
 * Puro, sem I/O.
 */
export type Cor = "cinza" | "azul" | "verde" | "laranja" | "violeta" | "vermelho" | "verde-agua";
export const CORES: { key: Cor; label: string; ponto: string }[] = [
  { key: "cinza", label: "Cinza", ponto: "bg-muted-foreground/60" },
  { key: "azul", label: "Azul", ponto: "bg-info" },
  { key: "verde-agua", label: "Verde-água", ponto: "bg-progress" },
  { key: "laranja", label: "Laranja", ponto: "bg-warning" },
  { key: "violeta", label: "Violeta", ponto: "bg-accent-violet" },
  { key: "verde", label: "Verde", ponto: "bg-success" },
  { key: "vermelho", label: "Vermelho", ponto: "bg-danger" },
];
export const pontoDe = (cor: Cor) => CORES.find((c) => c.key === cor)?.ponto ?? CORES[0].ponto;

/** O que move o lead para a fase sozinho. */
export type Gatilho = "proposta_enviada" | "proposta_aceita";
export const GATILHOS: { key: Gatilho; label: string }[] = [
  { key: "proposta_enviada", label: "Quando a proposta é enviada" },
  { key: "proposta_aceita", label: "Quando a proposta é aceita" },
];

export interface Fase { id: string; nome: string; cor: Cor; /** Chance de fechar, 0 a 100. */ chance: number; gatilho: Gatilho | null }
export interface FasePos { id: string; nome: string }
export interface Funil {
  tipo: string;
  /** Fases em aberto, na ordem. A primeira é onde o lead novo entra. */
  fases: Fase[];
  ganho: string;
  perdido: string;
  /** Depois da venda (asa direita do desenho). */
  posVenda: FasePos[];
  /** Nomes das etapas da prospecção, quando a pessoa muda. */
  prospeccao: Record<string, string>;
}

export interface TipoFunil { key: string; nome: string; paraQuem: string; fases: [nome: string, chance: number, gatilho?: Gatilho][] }
const ENV: Gatilho = "proposta_enviada";
const ACE: Gatilho = "proposta_aceita";
export const TIPOS: TipoFunil[] = [
  { key: "servicos", nome: "Serviço sob proposta", paraQuem: "Estúdios, agências e freelancers", fases: [["Novo", 10], ["Em contato", 20], ["Proposta enviada", 50, ENV], ["Negociação", 70, ACE]] },
  { key: "consultiva", nome: "Venda consultiva", paraQuem: "Consultorias e projetos sob medida", fases: [["Novo", 5], ["Qualificação", 15], ["Diagnóstico", 30], ["Solução apresentada", 45], ["Proposta", 60, ENV], ["Negociação", 75, ACE]] },
  { key: "prospeccao", nome: "Prospecção ativa", paraQuem: "Quem vai atrás do cliente", fases: [["Respondeu", 10], ["Reunião marcada", 25], ["Reunião feita", 40], ["Proposta", 55, ENV], ["Negociação", 75, ACE]] },
  { key: "inbound", nome: "Marketing e conteúdo", paraQuem: "Quem recebe contatos pelo site e redes", fases: [["Novo contato", 5], ["Interessado", 15], ["Pronto para conversar", 30], ["Reunião", 45], ["Proposta", 60, ENV], ["Negociação", 75, ACE]] },
  { key: "rapida", nome: "Venda rápida", paraQuem: "Produto ou serviço de preço fechado", fases: [["Novo", 15], ["Em atendimento", 35], ["Orçamento enviado", 60, ENV], ["Aguardando pagamento", 85, ACE]] },
  { key: "assinatura", nome: "Assinatura com teste", paraQuem: "Software e serviços mensais", fases: [["Cadastro", 10], ["Demonstração", 30], ["Em teste", 50], ["Proposta", 65, ENV], ["Aguardando decisão", 80, ACE]] },
  { key: "grandes", nome: "Contas grandes", paraQuem: "Venda longa, com várias pessoas decidindo", fases: [["Conta mapeada", 5], ["Contato com quem decide", 15], ["Necessidade confirmada", 30], ["Projeto piloto", 45], ["Proposta", 60, ENV], ["Compras e jurídico", 80, ACE]] },
  { key: "visita", nome: "Visita ou avaliação", paraQuem: "Arquitetura, imóveis, clínicas e obras", fases: [["Novo", 10], ["Visita marcada", 25], ["Visita feita", 45], ["Orçamento", 60, ENV], ["Documentação", 85, ACE]] },
  { key: "lancamento", nome: "Lançamento e cursos", paraQuem: "Turmas, eventos e infoprodutos", fases: [["Inscrito", 5], ["Participou", 15], ["Demonstrou interesse", 35], ["Oferta enviada", 55, ENV], ["Pagamento iniciado", 80, ACE]] },
  { key: "parcerias", nome: "Parcerias e revenda", paraQuem: "Quem vende por outros negócios", fases: [["Possível parceiro", 10], ["Primeira conversa", 25], ["Alinhamento", 45], ["Termos enviados", 65, ENV], ["Ajustes finais", 80, ACE]] },
  { key: "branco", nome: "Começar do zero", paraQuem: "Monte as suas fases", fases: [["Novo", 10]] },
];
const CORES_ORDEM: Cor[] = ["cinza", "azul", "verde-agua", "laranja", "violeta", "azul", "verde-agua", "laranja"];
/** Ids das fases de "Serviço sob proposta" são os do sistema antigo: quem já usa não perde nada. */
const IDS_SERVICOS = ["novo", "contato", "proposta", "negociacao"];

export const POS_VENDA_PADRAO: FasePos[] = [
  { id: "inicio", nome: "Início" }, { id: "entrega", nome: "Em entrega" }, { id: "pos_entrega", nome: "Pós-entrega" },
  { id: "depoimento", nome: "Depoimento" }, { id: "indicacao", nome: "Indicação" }, { id: "novo_pedido", nome: "Novo pedido" },
];

export function funilDoTipo(key: string, base?: Pick<Funil, "ganho" | "perdido" | "posVenda" | "prospeccao">): Funil {
  const t = TIPOS.find((x) => x.key === key) ?? TIPOS[0];
  return {
    tipo: t.key,
    fases: t.fases.map(([nome, chance, gatilho], i) => ({ id: t.key === "servicos" ? IDS_SERVICOS[i] : `${t.key}-${i + 1}`, nome, chance, cor: CORES_ORDEM[i], gatilho: gatilho ?? null })),
    ganho: base?.ganho ?? "Ganho",
    perdido: base?.perdido ?? "Perdido",
    posVenda: base?.posVenda ?? POS_VENDA_PADRAO,
    prospeccao: base?.prospeccao ?? {},
  };
}

export const MAX_FASES = 12;
const texto = (v: unknown, max = 40) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const idValido = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9_-]{1,40}$/i.test(v) && v !== "ganho" && v !== "perdido";

/** Aceita só o que tem forma de funil; null se não sobrar nenhuma fase. */
export function sanitizarFunil(raw: unknown): Funil | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const ids = new Set<string>();
  const gatilhos = new Set<string>();
  const fases = (Array.isArray(r.fases) ? r.fases : []).flatMap((f: Record<string, unknown> | null): Fase[] => {
    const nome = texto(f?.nome);
    if (!f || !nome || !idValido(f.id) || ids.has(f.id) || ids.size >= MAX_FASES) return [];
    ids.add(f.id);
    const g = GATILHOS.find((x) => x.key === f.gatilho)?.key ?? null;
    const livre = g && !gatilhos.has(g);
    if (livre) gatilhos.add(g);
    const chance = typeof f.chance === "number" && Number.isFinite(f.chance) ? Math.min(100, Math.max(0, Math.round(f.chance))) : 0;
    return [{ id: f.id, nome, chance, cor: CORES.find((c) => c.key === f.cor)?.key ?? "cinza", gatilho: livre ? g : null }];
  });
  if (!fases.length) return null;
  const pos = new Set<string>();
  const posVenda = (Array.isArray(r.posVenda) ? r.posVenda : POS_VENDA_PADRAO).flatMap((f: Record<string, unknown> | null): FasePos[] => {
    const nome = texto(f?.nome);
    if (!f || !nome || !idValido(f.id) || pos.has(f.id) || pos.size >= MAX_FASES) return [];
    pos.add(f.id);
    return [{ id: f.id, nome }];
  });
  const nomes = r.prospeccao && typeof r.prospeccao === "object" ? (r.prospeccao as Record<string, unknown>) : {};
  return {
    tipo: TIPOS.some((t) => t.key === r.tipo) ? (r.tipo as string) : "branco",
    fases, posVenda,
    ganho: texto(r.ganho) || "Ganho",
    perdido: texto(r.perdido) || "Perdido",
    prospeccao: Object.fromEntries(["fila", "abordada", "respondeu", "lead", "encerrada"].flatMap((k) => (texto(nomes[k]) ? [[k, texto(nomes[k])]] : []))),
  };
}

/** Funil salvo ou, para quem ainda não escolheu, o padrão com os nomes que já usava. */
export function lerFunil(s: { funil?: unknown; stage_labels?: Record<string, string | undefined> | null }): Funil {
  const salvo = sanitizarFunil(s.funil);
  if (salvo) return salvo;
  const f = funilDoTipo("servicos");
  const l = s.stage_labels ?? {};
  return { ...f, fases: f.fases.map((x) => ({ ...x, nome: l[x.id] || x.nome })), ganho: l.ganho || f.ganho, perdido: l.perdido || f.perdido };
}

/* ── Leituras ── */

export const nomeDaFase = (f: Funil, id: string) => (id === "ganho" ? f.ganho : id === "perdido" ? f.perdido : (f.fases.find((x) => x.id === id)?.nome ?? f.fases[0].nome));
export const faseValida = (f: Funil, id: unknown): id is string => id === "ganho" || id === "perdido" || f.fases.some((x) => x.id === id);
/** Fase onde o lead aparece. Uma que não existe mais cai na primeira, para ninguém sumir do quadro. */
export const faseDoLead = (f: Funil, stage: string) => (faseValida(f, stage) ? stage : f.fases[0].id);
/** Todas as colunas do quadro, na ordem. */
export const colunas = (f: Funil): { id: string; nome: string; ponto: string; fixa: boolean }[] => [
  ...f.fases.map((x) => ({ id: x.id, nome: x.nome, ponto: pontoDe(x.cor), fixa: false })),
  { id: "ganho", nome: f.ganho, ponto: "bg-success", fixa: true },
  { id: "perdido", nome: f.perdido, ponto: "bg-border", fixa: true },
];
/** Para onde um gatilho leva o lead; null se não há fase para isso ou ele já passou dela. */
export function destinoDoGatilho(f: Funil, stage: string, g: Gatilho): string | null {
  if (stage === "ganho" || stage === "perdido") return null;
  const alvo = f.fases.findIndex((x) => x.gatilho === g);
  const atual = f.fases.findIndex((x) => x.id === faseDoLead(f, stage));
  return alvo > atual ? f.fases[alvo].id : null;
}
/** Leads com a fase conferida e a chance da fase quando não têm uma própria: é o que as contas do pipeline usam. */
export const comFunil = <L extends { stage: string; probabilidade?: number | null }>(leads: L[], f: Funil): L[] =>
  leads.map((l) => {
    const stage = faseDoLead(f, l.stage);
    return { ...l, stage, probabilidade: l.probabilidade ?? f.fases.find((x) => x.id === stage)?.chance ?? null };
  });
export const posDoLead = (f: Funil, l: { pos_venda?: string | null }) => f.posVenda.find((x) => x.id === l.pos_venda)?.id ?? f.posVenda[0]?.id ?? null;

/* ── Edição ── */

export const novoId = () => `f-${Math.random().toString(36).slice(2, 10)}`;
export const novaFase = (nome: string, depoisDe?: Fase): Fase => ({ id: novoId(), nome, cor: depoisDe?.cor ?? "azul", chance: depoisDe?.chance ?? 10, gatilho: null });

/** Move o item de `de` para a posição `para`. */
export function reordenar<T>(xs: T[], de: number, para: number): T[] {
  if (de < 0 || de >= xs.length) return xs;
  const ys = [...xs];
  const [x] = ys.splice(de, 1);
  ys.splice(Math.max(0, Math.min(ys.length, para)), 0, x);
  return ys;
}

/**
 * Sugestão de para onde vão os leads das fases que saem: mesma fase (id),
 * mesmo nome, mesmo gatilho ou a chance de fechar mais próxima.
 */
export function sugerirDestinos(de: Funil, para: Funil): Record<string, string> {
  return Object.fromEntries(
    de.fases.filter((f) => !para.fases.some((x) => x.id === f.id)).map((f) => {
      const alvo =
        para.fases.find((x) => x.nome.toLowerCase() === f.nome.toLowerCase()) ??
        (f.gatilho && para.fases.find((x) => x.gatilho === f.gatilho)) ??
        [...para.fases].sort((a, b) => Math.abs(a.chance - f.chance) - Math.abs(b.chance - f.chance))[0];
      return [f.id, (alvo || para.fases[0]).id];
    })
  );
}
