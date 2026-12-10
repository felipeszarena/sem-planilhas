/**
 * Pesquisa de empresas: notícias reais (RSS, sem IA) + a IA da pessoa escolhe
 * quem combina com o perfil (geral ou de um ICP). Regra de prova: toda empresa
 * aponta para uma matéria que foi lida. Puro: a rede e a IA chegam por parâmetro.
 */
import { perfilDaPesquisa, type Icp } from "./icp.ts";
import type { NovoProspect, Perfil } from "./prospeccao.ts";
import { chavesDoProspect } from "./identidade.ts";

export type Materia = { titulo: string; link: string; data: string | null; resumo: string; fonte: string };
export type Gerar = (prompt: string) => Promise<string>;
export type Buscar = (url: string) => Promise<string>;

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function limpar(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENT[e.toLowerCase()] ?? m)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const tag = (b: string, n: string) => b.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, "i"))?.[1] ?? "";

export function lerFeed(xml: string, fonte: string): Materia[] {
  const blocos = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  return blocos.flatMap((b) => {
    const titulo = limpar(tag(b, "title"));
    const link = limpar(tag(b, "link")) || (b.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "");
    if (!titulo || !/^https?:\/\//.test(link)) return [];
    return [{ titulo, link, data: limpar(tag(b, "pubDate") || tag(b, "published") || tag(b, "updated")) || null, resumo: limpar(tag(b, "description") || tag(b, "summary")).slice(0, 300), fonte: limpar(tag(b, "source")) || fonte }];
  });
}

/** Das últimas `dias`, sem repetir link nem título. */
export function recentes(ms: Materia[], agora: number, dias = 14): Materia[] {
  const vistos = new Set<string>();
  return ms.filter((m) => {
    const t = m.data ? Date.parse(m.data) : NaN;
    if (Number.isFinite(t) && agora - t > dias * 864e5) return false;
    const k = m.titulo.toLowerCase().slice(0, 90);
    if (vistos.has(m.link) || vistos.has(k)) return false;
    vistos.add(m.link).add(k);
    return true;
  });
}

/** Busca do Google Notícias em RSS, em português do Brasil. */
export const urlNoticias = (q: string) => `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:14d`)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;

/** Primeiro bloco JSON da resposta (modelos às vezes cercam com texto ou ```). */
export function extrairJson<T>(texto: string): T {
  const limpo = texto.replace(/```(?:json)?/g, "");
  const ini = limpo.search(/[[{]/);
  const fim = Math.max(limpo.lastIndexOf("]"), limpo.lastIndexOf("}"));
  if (ini < 0 || fim < ini) throw new Error("A resposta da IA não trouxe JSON.");
  return JSON.parse(limpo.slice(ini, fim + 1)) as T;
}

export function promptBuscas(p: Perfil): string {
  return `Você monta buscas de notícias para prospecção.
O que a pessoa vende: ${p.vende}
Quem procurar: ${p.bom}
Sinal de que a empresa precisa agora: ${p.sinal}
Onde esse cliente aparece: ${p.onde}

Escreva de 4 a 6 buscas curtas (2 a 6 palavras cada) para o Google Notícias em português, que tragam matérias recentes sobre empresas nesse momento. Use as palavras que um jornalista usaria (ex.: "startup capta rodada seed", "abre segunda unidade"). Sem aspas nem operadores.
Responda só com JSON: {"buscas": ["..."]}`;
}

export function promptSelecao(p: Perfil, lista: Materia[], max: number): string {
  return `Você faz prospecção para quem vende: ${p.vende}
Quem procurar: ${p.bom}
${p.ruim ? `Quem evitar: ${p.ruim}\n` : ""}Sinal de que precisa agora: ${p.sinal}

Das matérias abaixo, escolha as empresas que combinam. Use SÓ o que está nas matérias: não invente empresa, pessoa, cargo nem link.
Para cada uma devolva:
- empresa: o nome
- contato e cargo: a pessoa que decide citada na matéria (vazio se não houver)
- fato: o fato da matéria, escrito para completar a frase "Vi que a <empresa> ..." (ex.: "captou R$ 3 milhões numa rodada seed"), em minúsculas, sem ponto final
- link: o link EXATO da matéria
- combina: por que combina, em uma frase curta
- nota: de 0 a 100, quanto combina
- resumo: o que a matéria diz sobre a empresa, em 2 ou 3 frases. Só o que está escrito: não deduza ordem, causa nem mudança de cidade
- pergunta: UMA pergunta aberta para a primeira mensagem, sobre a experiência da pessoa com esse fato, que só faça sentido para ela. Sem citar valores, faturamento ou investidores (a não ser que a matéria diga que está captando), sem "X ou Y?" que trate uma escolha como defeito e sem falar do que você vende
- segunda_pergunta: a próxima pergunta, no mesmo assunto, para usar se a pessoa responder
No máximo ${max}. Se nenhuma combinar, devolva a lista vazia.
Responda só com JSON: {"empresas": [{"empresa": "", "contato": "", "cargo": "", "fato": "", "link": "", "combina": "", "nota": 0, "resumo": "", "pergunta": "", "segunda_pergunta": ""}]}

Matérias:
${lista.map((m, i) => `${i + 1}. ${m.titulo} — ${m.fonte} — ${m.link}${m.resumo ? ` — ${m.resumo}` : ""}`).join("\n")}`;
}

type Achado = { empresa?: unknown; contato?: unknown; cargo?: unknown; fato?: unknown; link?: unknown; combina?: unknown; nota?: unknown; resumo?: unknown; pergunta?: unknown; segunda_pergunta?: unknown };
const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Resposta da IA → empresas novas, só as que apontam para uma matéria lida e não estão na base. `existentes` = chaves de identidade (lib/identidade.ts). */
export function lerAchados(texto: string, materias: Materia[], existentes: Set<string>, icp: string | null, agora: number): NovoProspect[] {
  const { empresas = [] } = extrairJson<{ empresas?: Achado[] }>(texto);
  const porLink = new Map(materias.map((m) => [m.link, m]));
  const vistas = new Set(existentes);
  const out: NovoProspect[] = [];
  for (const a of Array.isArray(empresas) ? empresas : []) {
    const empresa = s(a.empresa, 120);
    const m = porLink.get(s(a.link, 2000));
    const fato = s(a.fato, 300).replace(/\.$/, "");
    const chaves = chavesDoProspect({ empresa });
    if (!empresa || !m || !fato || chaves.some((c) => vistas.has(c))) continue;
    chaves.forEach((c) => vistas.add(c));
    const quando = m.data && Number.isFinite(Date.parse(m.data)) ? new Date(Date.parse(m.data)).toISOString() : null;
    out.push({
      empresa, contato: s(a.contato, 120) || null, cargo: s(a.cargo, 120) || null, fato, fato_em: quando,
      fonte: m.fonte.slice(0, 120) || "Notícia", fonte_url: m.link, combina: s(a.combina, 300),
      nota: Math.max(0, Math.min(100, Math.round(Number(a.nota) || 50))),
      status: "fila", qualificada: false, adiada_ate: null, ultimo_toque: null, retomadas: 0, motivo: null, lead_id: null, anterior: null,
      email: null, linkedin: null, site: null, notas: [{ em: new Date(agora).toISOString(), texto: `Trazida pela pesquisa${icp ? " do ICP" : " geral"}: ${m.titulo}`, tipo: "acao" }], icp,
      resumo: s(a.resumo, 600) || null, pergunta: s(a.pergunta, 300) || null, segunda_pergunta: s(a.segunda_pergunta, 300) || null,
    });
  }
  return out;
}

export type ResultadoPesquisa = { novas: NovoProspect[]; buscas: string[]; lidas: number; falhas: string[] };

/** A pesquisa inteira: buscas → notícias → escolha da IA → empresas com prova. */
export async function pesquisar(o: { geral: Perfil; icp: Icp | null; gerar: Gerar; buscar: Buscar; existentes: Set<string>; agora: number; max?: number }): Promise<ResultadoPesquisa> {
  const perfil = perfilDaPesquisa(o.geral, o.icp);
  const { buscas = [] } = extrairJson<{ buscas?: unknown[] }>(await o.gerar(promptBuscas(perfil)));
  const qs = [...new Set(buscas.filter((b): b is string => typeof b === "string" && b.trim().length > 2).map((b) => b.trim().slice(0, 80)))].slice(0, 6);
  if (!qs.length) throw new Error("A IA não devolveu buscas. Confira o perfil em Meu negócio.");
  const falhas: string[] = [];
  const lotes = await Promise.all(qs.map(async (q) => {
    try { return lerFeed(await o.buscar(urlNoticias(q)), "Google Notícias"); } catch (e) { falhas.push(`${q} (${(e as Error).message})`); return []; }
  }));
  const lista = recentes(lotes.flat(), o.agora).slice(0, 120);
  if (!lista.length) return { novas: [], buscas: qs, lidas: 0, falhas };
  const novas = lerAchados(await o.gerar(promptSelecao(perfil, lista, o.max ?? 20)), lista, o.existentes, o.icp?.id ?? null, o.agora);
  return { novas, buscas: qs, lidas: lista.length, falhas };
}
