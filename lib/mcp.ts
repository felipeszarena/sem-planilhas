import "server-only";
import { faltamAbordar, faltamPesquisar, lerMeta, progressoDoDia } from "@/lib/meta";
import { timingSafeEqual } from "node:crypto";
import { repo, isDemo } from "@/lib/data";
import { hashToken } from "@/lib/cofre";
import { briefDaPesquisa, lerIcps, nomeDoIcp } from "@/lib/icp";
import { FUSO_PADRAO, lerRotinas, relogio } from "@/lib/rotinas";
import { aplicarNoBanco } from "@/lib/acoes";
import { CONFIG_VAZIA, filaDoDia, faltaNoPerfil, lerEdicao, STATUS_PROSPECT, type Acao, type NovoProspect, type Prospect, type StatusProspect } from "@/lib/prospeccao";
import { CORE_VERSION as VERSION } from "@/lib/version";
import { emitir } from "@/lib/webhooks";
import { empresaApi } from "@/lib/integracoes";
import { chavesDaBase, chavesDoProspect } from "./identidade.ts";

/**
 * Servidor MCP do Sem Planilhas (transporte HTTP, respostas em JSON). A IA da
 * pessoa (Claude, Codex, Gemini CLI, Copilot, OpenCode) lê o cliente ideal e
 * grava empresas com prova. O endereço leva um token secreto; só o hash fica salvo.
 */

type Args = Record<string, unknown>;
type Ferramenta = { descricao: string; schema: Record<string, unknown>; rodar: (a: Args) => Promise<unknown> };
const obj = (props: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties: props, required, additionalProperties: false });
const txt = (description: string) => ({ type: "string", description });
const num = (description: string) => ({ type: "number", description });

/** O token do endereço confere com o salvo? No demo, "demo" sempre entra. */
export async function tokenValido(token: string): Promise<boolean> {
  if (isDemo()) return token === "demo";
  const { prospeccao } = await repo().getSettings();
  const salvo = prospeccao?.mcp?.hash;
  if (!salvo || !token) return false;
  const a = Buffer.from(hashToken(token)), b = Buffer.from(salvo);
  return a.length === b.length && timingSafeEqual(a, b);
}

const curto = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const resumo = (p: Prospect, icps: ReturnType<typeof lerIcps>) => ({ id: p.id, empresa: p.empresa, contato: p.contato, cargo: p.cargo, etapa: STATUS_PROSPECT[p.status], fato: p.fato, link: p.fonte_url, nota: p.nota, icp: nomeDoIcp(icps, p.icp) ?? "geral", resumo_da_fonte: p.resumo ?? null, pergunta: p.pergunta ?? null, segunda_pergunta: p.segunda_pergunta ?? null });

async function contexto() {
  const r = repo();
  const { prospeccao } = await r.getSettings();
  return { r, perfil: prospeccao?.perfil ?? null, icps: lerIcps(prospeccao?.icps), meta: lerMeta(prospeccao?.meta), fuso: prospeccao?.fuso || FUSO_PADRAO };
}

/** Acha o ICP pelo id ou pelo nome (a IA costuma mandar o nome). null = geral; undefined = não existe. */
const semAcento = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
function acharIcp<T extends { id: string; nome: string }>(icps: T[], v: unknown): T | null | undefined {
  if (v == null || v === "" || v === "geral") return null;
  const n = semAcento(String(v));
  return icps.find((i) => i.id === v || semAcento(i.nome) === n || i.id === n.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
}

export const FERRAMENTAS: Record<string, Ferramenta> = {
  status: {
    descricao: "Como está a base do seu Sem Planilhas: cliente ideal preenchido, ICPs, empresas por etapa e a fila de hoje. Comece por aqui.",
    schema: obj({}),
    async rodar() {
      const { r, perfil, icps } = await contexto();
      const todos = await r.listProspects();
      const porEtapa = Object.fromEntries((Object.keys(STATUS_PROSPECT) as StatusProspect[]).map((s) => [STATUS_PROSPECT[s], todos.filter((p) => p.status === s).length]));
      return { modo: "app", cliente_ideal: perfil && !faltaNoPerfil(perfil).length ? "preenchido" : "falta preencher em Meu negócio", icps: icps.map((i) => ({ id: i.id, nome: i.nome })), empresas: todos.length, por_etapa: porEtapa, fila_de_hoje: filaDoDia(todos, Date.now()).length };
    },
  },
  brief_da_pesquisa: {
    descricao: "O pedido de pesquisa pronto: o que a pessoa vende, quem procurar, quem evitar, o sinal e onde pesquisar. Geral, ou estreitado por um ICP. Leia antes de pesquisar na web.",
    schema: obj({ icp: txt('id do ICP (veja status); vazio = pesquisa geral') }),
    async rodar(a) {
      const { r, perfil, icps, meta, fuso } = await contexto();
      if (!perfil || faltaNoPerfil(perfil).length) throw new Error("O cliente ideal ainda não foi preenchido em Meu negócio.");
      const icp = acharIcp(icps, a.icp);
      const prog = progressoDoDia(await r.listProspects(), Date.now(), fuso);
      if (icp === undefined) throw new Error(`ICP "${String(a.icp)}" não existe. Disponíveis: ${icps.map((i) => i.id).join(", ") || "nenhum"}.`);
      const faltam_hoje = faltamPesquisar(meta, prog);
      return { icp: icp?.id ?? "geral", brief: briefDaPesquisa(perfil, icp ?? null), meta_do_dia: { meta, pesquisadas_hoje: prog.pesquisadas, faltam_hoje }, depois: faltam_hoje ? `Para cada empresa com fato recente e link da fonte, chame adicionar_empresa com o mesmo icp. Pare em ${faltam_hoje} empresas novas: é o que falta para a meta de hoje.` : "A meta de pesquisa de hoje já foi batida. Só pesquise mais se a pessoa pedir." };
    },
  },
  listar_empresas: {
    descricao: "Empresas da base, para não repetir e para consultar. Filtre por etapa, ICP ou texto.",
    schema: obj({ etapa: txt("fila | abordada | respondeu | lead | encerrada"), icp: txt('id do ICP, ou "geral"'), busca: txt("Texto livre"), limite: num("Padrão 50") }),
    async rodar(a) {
      const { r, icps } = await contexto();
      const q = typeof a.busca === "string" ? a.busca.toLowerCase() : "";
      return (await r.listProspects())
        .filter((p) => (!a.etapa || p.status === a.etapa) && (!a.icp || (a.icp === "geral" ? !p.icp : p.icp === (acharIcp(icps, a.icp)?.id ?? a.icp))) && (!q || `${p.empresa} ${p.contato ?? ""} ${p.fato}`.toLowerCase().includes(q)))
        .slice(0, Math.min(200, Number(a.limite) || 50))
        .map((p) => resumo(p, icps));
    },
  },
  adicionar_empresa: {
    descricao: "Grava uma empresa na fila. Regra de prova: precisa de um fato recente e do link exato da fonte. Não invente empresa, pessoa nem link.",
    schema: obj({
      empresa: txt("Nome da empresa"),
      fato: txt('O fato, completando a frase "Vi que a <empresa> ..." (ex.: "abriu a segunda unidade"), sem ponto final'),
      link: txt("Link exato da fonte do fato (https)"),
      data_do_fato: txt("AAAA-MM-DD, se souber"),
      contato: txt("Quem decide"),
      cargo: txt("Cargo"),
      combina: txt("Por que combina, em uma frase"),
      nota: num("0 a 100"),
      icp: txt("id do ICP da pesquisa (vazio = geral)"),
      linkedin: txt("URL do LinkedIn do contato"),
      site: txt("Site da empresa"),
      resumo: txt("O que a fonte diz sobre a empresa, em 2 ou 3 frases, sem deduzir ordem, causa ou mudança"),
      pergunta: txt("UMA pergunta aberta para a primeira mensagem, sobre a experiência da pessoa com o fato. Sem valores, investidor ou 'X ou Y?' que trate uma escolha como defeito, sem citar o que se vende"),
      segunda_pergunta: txt("Próxima pergunta, no mesmo assunto, para usar se a pessoa responder"),
    }, ["empresa", "fato", "link"]),
    async rodar(a) {
      const { r, icps } = await contexto();
      if (!/^https:\/\/\S+$/.test(String(a.link ?? ""))) throw new Error("Sem link https da fonte, a empresa não entra (regra de prova).");
      const achado = acharIcp(icps, a.icp);
      if (achado === undefined) throw new Error(`ICP "${String(a.icp)}" não existe. Disponíveis: ${icps.map((i) => `${i.id} (${i.nome})`).join(", ") || "nenhum"}.`);
      const icp = achado?.id ?? null;
      const d = lerEdicao({ empresa: a.empresa, fato: String(a.fato ?? "").replace(/\.$/, ""), fonte_url: a.link, contato: a.contato, cargo: a.cargo, combina: a.combina, linkedin: a.linkedin, site: a.site });
      if ("erro" in d) throw new Error(d.erro);
      const base = chavesDaBase(await r.listProspects());
      const repetida = chavesDoProspect({ empresa: d.empresa!, site: d.site, contato: d.contato, linkedin: d.linkedin }).find((c) => base.has(c));
      if (repetida) return { ok: false, motivo: `Já está na base (mesmo ${({ dom: "site", nome: "nome", li: "LinkedIn", ig: "Instagram", email: "e-mail", pessoa: "contato" } as Record<string, string>)[repetida.split(":")[0]] ?? "perfil"}).` };
      const quando = typeof a.data_do_fato === "string" && /^\d{4}-\d{2}-\d{2}$/.test(a.data_do_fato) ? new Date(`${a.data_do_fato}T12:00:00Z`).toISOString() : null;
      const novo: NovoProspect = {
        empresa: d.empresa!, fato: d.fato!, fato_em: quando, contato: d.contato ?? null, cargo: d.cargo ?? null,
        fonte: new URL(String(a.link)).hostname.replace(/^www\./, ""), fonte_url: d.fonte_url ?? null, combina: d.combina ?? "",
        nota: Math.max(0, Math.min(100, Math.round(Number(a.nota) || 50))), status: "fila", qualificada: false, adiada_ate: null, ultimo_toque: null,
        retomadas: 0, motivo: null, lead_id: null, anterior: null, email: null, linkedin: d.linkedin ?? null, site: d.site ?? null,
        notas: [{ em: new Date().toISOString(), texto: "Trazida pela sua IA (MCP)", tipo: "acao" }], icp,
        resumo: curto(a.resumo, 600), pergunta: curto(a.pergunta, 300), segunda_pergunta: curto(a.segunda_pergunta, 300),
      };
      const [p] = await r.createProspects([novo]);
      if (p) emitir("empresa.nova", empresaApi(p));
      return { ok: true, id: p?.id, na_fila: true };
    },
  },
  completar_conversa: {
    descricao: "Completa uma empresa que já está na base com o resumo da fonte, a pergunta da primeira mensagem e a segunda pergunta. Leia a fonte (o link) antes de escrever.",
    schema: obj({
      id: txt("id da empresa (veja listar_empresas)"),
      resumo: txt("O que a fonte diz sobre a empresa, em 2 ou 3 frases, sem deduzir ordem, causa ou mudança"),
      pergunta: txt("UMA pergunta aberta para a primeira mensagem, sobre a experiência da pessoa com o fato"),
      segunda_pergunta: txt("Próxima pergunta, no mesmo assunto, para usar se a pessoa responder"),
    }, ["id"]),
    async rodar(a) {
      const { r } = await contexto();
      const patch = Object.fromEntries((["resumo", "pergunta", "segunda_pergunta"] as const).map((k) => [k, curto(a[k], k === "resumo" ? 600 : 300)]).filter(([, v]) => v));
      if (!Object.keys(patch).length) throw new Error("Mande ao menos um: resumo, pergunta ou segunda_pergunta.");
      const p = await r.updateProspect(String(a.id ?? ""), patch);
      return p ? { ok: true, id: p.id } : { ok: false, motivo: "Empresa não encontrada." };
    },
  },
  marcar: {
    descricao: "Registra o que a pessoa fez com uma empresa: abordei, qualificar (prioridade), adiar, descartar, respondeu, reenviei ou encerrar. Use quando ela contar, nunca por conta própria.",
    schema: obj({ id: txt("id da empresa (veja fila_do_dia ou listar_empresas)"), acao: txt("abordei | qualificar | adiar | descartar | respondeu | reenviei | encerrar"), motivo: txt("Para descartar: Porte errado, Setor errado, Não é o momento, Já conheço ou Outro") }, ["id", "acao"]),
    async rodar(a) {
      const r = await aplicarNoBanco(String(a.id ?? ""), String(a.acao ?? "") as Acao, { motivo: typeof a.motivo === "string" ? a.motivo : null, origem: "sua IA" });
      if (!r.ok) throw new Error(r.error);
      return { ok: true, empresa: r.p.empresa, etapa: STATUS_PROSPECT[r.p.status] };
    },
  },
  concluir_rotina: {
    descricao: "Fecha uma pesquisa agendada: registra quantas empresas novas foram gravadas, para aparecer em Rotinas e Conexões.",
    schema: obj({ novas: num("Quantas empresas novas você gravou"), icp: txt('id do ICP pesquisado, ou "geral"'), rotina: txt("id da rotina, quando veio de uma pesquisa agendada") }, ["novas"]),
    async rodar(a) {
      const r = repo();
      const s = await r.getSettings();
      const em = new Date().toISOString();
      const icp = a.icp && a.icp !== "geral" ? String(a.icp).slice(0, 40) : null;
      const c = { ...CONFIG_VAZIA, ...s.prospeccao };
      // Sinal da rotina da máquina: marca o dia (no fuso da pessoa) para ela não aparecer como atrasada.
      const id = typeof a.rotina === "string" ? a.rotina.slice(0, 40) : "";
      const daRotina = id && lerRotinas(c.rotinas).some((x) => x.id === id);
      const marca = daRotina ? { rodadas: { ...c.rodadas, [id]: relogio(Date.now(), c.fuso || FUSO_PADRAO).data }, rodou_em: { ...c.rodou_em, [id]: em } } : {};
      await r.updateSettings({ prospeccao: { ...c, ...marca, pesquisa_em: em, ultima: { em, icp, novas: Math.max(0, Math.round(Number(a.novas) || 0)), lidas: 0, erro: null, origem: "agendada" } } });
      return { ok: true, rotina: daRotina ? id : null };
    },
  },
  fila_do_dia: {
    descricao: "Quem abordar hoje, na ordem da fila, com o motivo e o link.",
    schema: obj({ limite: num("Padrão 10") }),
    async rodar(a) {
      const { r, icps, meta, fuso } = await contexto();
      const todos = await r.listProspects();
      // Respeita a meta do dia: não passa do que falta abordar hoje.
      const cabe = faltamAbordar(meta, progressoDoDia(todos, Date.now(), fuso));
      return filaDoDia(todos, Date.now()).slice(0, Math.min(50, Number(a.limite) || 10, cabe)).map((p) => resumo(p, icps));
    },
  },
};

type Msg = { jsonrpc?: string; id?: string | number | null; method?: string; params?: { name?: string; arguments?: Args; protocolVersion?: unknown } };

/** Uma mensagem JSON-RPC → resposta, ou null para notificação. */
export async function responder(m: Msg): Promise<object | null> {
  if (m.id === undefined) return null;
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: m.id, result });
  const erro = (code: number, message: string) => ({ jsonrpc: "2.0", id: m.id ?? null, error: { code, message } });
  switch (m.method) {
    case "initialize":
      return ok({
        protocolVersion: typeof m.params?.protocolVersion === "string" ? m.params.protocolVersion : "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "sem-planilhas", version: VERSION },
        instructions: "Base de prospecção do Sem Planilhas. Comece por status e brief_da_pesquisa. Toda empresa precisa de um fato recente e do link da fonte.",
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: Object.entries(FERRAMENTAS).map(([name, f]) => ({ name, description: f.descricao, inputSchema: f.schema })) });
    case "tools/call": {
      const f = FERRAMENTAS[m.params?.name ?? ""];
      if (!f) return erro(-32602, `Ferramenta desconhecida: ${m.params?.name}`);
      try {
        return ok({ content: [{ type: "text", text: JSON.stringify(await f.rodar(m.params?.arguments ?? {}), null, 2) }] });
      } catch (e) {
        return ok({ content: [{ type: "text", text: (e as Error).message }], isError: true });
      }
    }
    default:
      return erro(-32601, `Método não suportado: ${m.method}`);
  }
}
