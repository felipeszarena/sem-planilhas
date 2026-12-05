import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createInterface } from "node:readline";
import { briefDaPesquisa, CONFIG_PATH, lerConfig, type Config } from "./config.ts";
import { abrir, type DB, type Prospect } from "./db.ts";
import { ACOES, aplicar, type Acao } from "./actions.ts";
import { filaAbordagem } from "./queue.ts";
import { montarMensagem } from "./research.ts";
import { VERSAO } from "./versao.ts";

/** Servidor MCP por stdio (JSON-RPC 2.0, uma mensagem por linha), sem dependências.
 * Dá à IA da pessoa (Claude Code, Codex…) acesso à base: config do cliente ideal,
 * prospects, fila, ações e dossiês de pesquisa profunda. */

type Args = Record<string, unknown>;
type Ferramenta = { descricao: string; schema: Record<string, unknown>; rodar: (db: DB, a: Args) => unknown };

const obj = (props: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties: props, required, additionalProperties: false });
const txt = (description: string) => ({ type: "string", description });
const num = (description: string) => ({ type: "number", description });

function configOuNada(): Config | null {
  return existsSync(CONFIG_PATH) ? lerConfig() : null;
}

const resumo = (p: Prospect) => ({ id: p.id, icp: p.icp ?? "geral", empresa: p.empresa, contato: p.contato, cargo: p.cargo, faixa: p.faixa, fit: p.fit, status: p.status, gatilho: p.gatilho, gatilho_url: p.gatilho_url, pesquisar_mais: Boolean(p.pesquisar_mais) });

export const FERRAMENTAS: Record<string, Ferramenta> = {
  status: {
    descricao: "Números da base: prospects, fila de abordagem, abordados hoje, dossiês e se o cliente ideal já foi configurado.",
    schema: obj({}),
    rodar(db) {
      const c = (q: string) => (db.prepare(q).get() as { n: number }).n;
      return {
        config: existsSync(CONFIG_PATH) ? CONFIG_PATH : "ainda não existe: rode o fluxo de cliente ideal (salvar_config)",
        prospects: c("select count(*) n from prospects"),
        na_fila: filaAbordagem(db.prepare("select * from prospects").all() as Prospect[]).length,
        abordados_hoje: c("select count(*) n from alertas where acao = 'abordei' and date(acao_em) = date('now')"),
        dossies: c("select count(*) n from dossies"),
        icps: (configOuNada()?.icps ?? []).map((i) => ({ id: i.id, nome: i.nome })),
      };
    },
  },

  ler_config: {
    descricao: "Lê o sem-planilhas.config.json: negócio, cliente ideal, fora do perfil, faixas foco/radar, régua de mensagens e ritmo.",
    schema: obj({}),
    rodar: () => configOuNada() ?? { erro: "Sem config ainda. Monte o cliente ideal com a pessoa e grave com salvar_config." },
  },

  salvar_config: {
    descricao: "Grava o sem-planilhas.config.json inteiro (mesmo formato do ler_config). Use depois que a pessoa aprovar o cliente ideal e a régua.",
    schema: obj({ config: { type: "object", description: "O config completo" } }, ["config"]),
    rodar(_db, a) {
      const cfg = a.config as Config;
      const faltando = ["negocio", "faixas", "regua", "voce", "ritmo"].filter((k) => !(cfg as Record<string, unknown>)?.[k]);
      if (faltando.length) throw new Error(`Faltam campos no config: ${faltando.join(", ")}`);
      if (dirname(CONFIG_PATH) !== ".") mkdirSync(dirname(CONFIG_PATH), { recursive: true });
      writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2) + "\n");
      return { ok: true, caminho: CONFIG_PATH };
    },
  },

  brief_da_pesquisa: {
    descricao:
      "O pedido de pesquisa pronto para seguir: geral ou estreitado por um ICP (recorte do cliente ideal). Use antes de pesquisar na web ou de chamar o hyperresearch, e passe o mesmo icp ao adicionar_prospect.",
    schema: obj({ icp: txt('id do ICP (veja status ou ler_config); vazio ou "geral" = pesquisa geral') }),
    rodar(_db, a) {
      const cfg = configOuNada();
      if (!cfg) throw new Error("Sem config ainda. Monte o cliente ideal e grave com salvar_config.");
      return { icp: a.icp || "geral", brief: briefDaPesquisa(cfg, a.icp ? String(a.icp) : null) };
    },
  },

  fila_do_dia: {
    descricao: "Próximos prospects a abordar, na ordem da fila (qualificados e foco primeiro; sem prova não entram), com a mensagem pronta.",
    schema: obj({ limite: num("Quantos (padrão 10)") }),
    rodar(db, a) {
      const fila = filaAbordagem(db.prepare("select * from prospects").all() as Prospect[]);
      return fila.slice(0, Number(a.limite) || 10).map((p) => ({ ...resumo(p), mensagem: p.mensagem }));
    },
  },

  listar_prospects: {
    descricao: "Busca prospects por etapa ou por texto (empresa, contato, gatilho).",
    schema: obj({ status: txt("identificado | qualificado | abordado | respondeu | reuniao | convertido | descartado"), busca: txt("Texto livre"), icp: txt('id do ICP, ou "geral" para os da pesquisa geral'), limite: num("Padrão 30") }),
    rodar(db, a) {
      const busca = a.busca ? `%${String(a.busca).toLowerCase()}%` : null;
      const ps = db
        .prepare(`select * from prospects where (? is null or status = ?) and (? is null or coalesce(icp, 'geral') = ?) and (? is null or lower(empresa || ' ' || coalesce(contato,'') || ' ' || coalesce(gatilho,'')) like ?) order by id desc limit ?`)
        .all((a.status as string) ?? null, (a.status as string) ?? null, (a.icp as string) ?? null, (a.icp as string) ?? null, busca, busca, Number(a.limite) || 30) as Prospect[];
      return ps.map(resumo);
    },
  },

  adicionar_prospect: {
    descricao:
      "Adiciona uma empresa à base. Regra de prova: sem gatilho_url (link real do fato que motiva a abordagem), entra marcada para pesquisar mais e fica fora da fila. Sem mensagem, a régua do config é preenchida.",
    schema: obj(
      {
        empresa: txt("Nome da empresa"),
        site: txt("Domínio, sem https"),
        contato: txt("Nome da pessoa decisora"),
        cargo: txt("Cargo"),
        linkedin: txt("URL do LinkedIn"),
        faixa: txt("foco | radar"),
        fit: num("0 a 100, contra o cliente ideal"),
        gatilho: txt("O fato que mostra que precisa agora, com data"),
        gatilho_url: txt("Link exato da fonte do gatilho"),
        pergunta: txt("Pergunta curta para abrir conversa sobre o gatilho"),
        mensagem: txt("Mensagem pronta (opcional)"),
        fonte: txt("De onde veio (ex.: hyperresearch · estudo de mercado)"),
        icp: txt("id do ICP da pesquisa que achou a empresa (vazio = geral)"),
      },
      ["empresa"]
    ),
    rodar(db, a) {
      const s = (k: string) => (a[k] == null || a[k] === "" ? null : String(a[k]));
      const empresa = s("empresa")!;
      if (db.prepare("select 1 from prospects where lower(empresa) = lower(?)").get(empresa)) return { ok: false, motivo: "Já existe na base" };
      const cfg = configOuNada();
      const icp = s("icp") === "geral" ? null : s("icp");
      if (icp && !cfg?.icps?.some((i) => i.id === icp)) throw new Error(`ICP "${icp}" não existe no config.`);
      const regua = icp && cfg ? { ...cfg, regua: { ...cfg.regua, convite: cfg.icps!.find((i) => i.id === icp)!.convite || cfg.regua.convite } } : cfg;
      const mensagem = s("mensagem") ?? (regua ? montarMensagem(regua, { empresa, contato: s("contato"), gatilho: s("gatilho"), pergunta: s("pergunta") }) : null);
      const provado = Boolean(s("gatilho_url")?.startsWith("http"));
      const r = db
        .prepare("insert or ignore into prospects (empresa, site, contato, cargo, linkedin, faixa, fit, gatilho, gatilho_url, fonte, mensagem, pesquisar_mais, icp) values (?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .run(empresa, s("site")?.replace(/^https?:\/\//, "").replace(/\/$/, "") ?? null, s("contato"), s("cargo"), s("linkedin"), a.faixa === "radar" ? "radar" : "foco", Number(a.fit) || null, s("gatilho"), s("gatilho_url"), s("fonte") ?? "MCP", mensagem, provado ? 0 : 1, icp);
      if (!r.changes) return { ok: false, motivo: "Site já cadastrado em outra empresa" };
      const aviso = !provado ? "Sem link de prova: marcado para pesquisar mais" : !mensagem ? "Sem mensagem: grave o config (salvar_config) ou mande a mensagem" : undefined;
      return { ok: true, id: Number(r.lastInsertRowid), na_fila: provado && Boolean(mensagem), aviso };
    },
  },

  marcar: {
    descricao: `Registra uma ação num prospect: ${ACOES.join(", ")}.`,
    schema: obj({ id: num("id do prospect"), acao: txt(ACOES.join(" | ")) }, ["id", "acao"]),
    rodar(db, a) {
      if (!ACOES.includes(a.acao as Acao)) throw new Error(`Ação inválida. Use: ${ACOES.join(", ")}`);
      const p = aplicar(db, Number(a.id), a.acao as Acao);
      return p ? resumo(p) : { erro: "Prospect não encontrado" };
    },
  },

  salvar_dossie: {
    descricao:
      "Guarda o resultado de uma pesquisa profunda (ex.: relatório do hyperresearch): estudo de mercado (sem prospect_id) ou dossiê de uma conta (com prospect_id). Guarde o relatório em markdown e as URLs das fontes.",
    schema: obj(
      { tipo: txt("mercado | conta"), titulo: txt("Título curto"), conteudo: txt("Relatório em markdown"), prospect_id: num("Para dossiê de conta"), fontes: { type: "array", items: { type: "string" }, description: "URLs citadas" } },
      ["tipo", "titulo", "conteudo"]
    ),
    rodar(db, a) {
      const tipo = a.tipo === "conta" ? "conta" : "mercado";
      if (tipo === "conta" && !db.prepare("select 1 from prospects where id = ?").get(Number(a.prospect_id))) throw new Error("Dossiê de conta precisa de um prospect_id existente");
      const r = db
        .prepare("insert into dossies (prospect_id, tipo, titulo, conteudo, fontes) values (?,?,?,?,?)")
        .run(tipo === "conta" ? Number(a.prospect_id) : null, tipo, String(a.titulo), String(a.conteudo), JSON.stringify(a.fontes ?? []));
      if (tipo === "conta") db.prepare("insert into toques (prospect_id, tipo, resumo) values (?, 'dossie', ?)").run(Number(a.prospect_id), String(a.titulo));
      return { ok: true, id: Number(r.lastInsertRowid) };
    },
  },

  ler_dossies: {
    descricao: "Lista os dossiês guardados (estudos de mercado e de contas). Com id, devolve o conteúdo inteiro.",
    schema: obj({ id: num("Dossiê específico"), prospect_id: num("Só os de uma conta"), tipo: txt("mercado | conta") }),
    rodar(db, a) {
      if (a.id != null) {
        const d = db.prepare("select * from dossies where id = ?").get(Number(a.id)) as Record<string, unknown> | undefined;
        return d ? { ...d, fontes: JSON.parse(String(d.fontes ?? "[]")) } : { erro: "Dossiê não encontrado" };
      }
      return db
        .prepare("select id, criado_em, tipo, prospect_id, titulo, length(conteudo) tamanho from dossies where (? is null or prospect_id = ?) and (? is null or tipo = ?) order by id desc limit 50")
        .all(a.prospect_id == null ? null : Number(a.prospect_id), a.prospect_id == null ? null : Number(a.prospect_id), (a.tipo as string) ?? null, (a.tipo as string) ?? null);
    },
  },
};

type Msg = { jsonrpc: "2.0"; id?: number | string | null; method?: string; params?: Record<string, any> };

/** Responde uma mensagem JSON-RPC (ou nada, se for notificação). Exposto para os testes. */
export function responder(db: DB, m: Msg): object | null {
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: m.id, result });
  const erro = (code: number, message: string) => ({ jsonrpc: "2.0", id: m.id ?? null, error: { code, message } });
  if (m.id === undefined) return null; // notificação (ex.: notifications/initialized)
  switch (m.method) {
    case "initialize":
      return ok({
        protocolVersion: m.params?.protocolVersion ?? "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "sem-planilhas", version: VERSAO },
        instructions: "Base de prospecção do Sem Planilhas. Comece por status e ler_config. Toda empresa precisa de um link de prova do gatilho para entrar na fila.",
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: Object.entries(FERRAMENTAS).map(([name, f]) => ({ name, description: f.descricao, inputSchema: f.schema })) });
    case "tools/call": {
      const f = FERRAMENTAS[m.params?.name];
      if (!f) return erro(-32602, `Ferramenta desconhecida: ${m.params?.name}`);
      try {
        const r = f.rodar(db, m.params?.arguments ?? {});
        return ok({ content: [{ type: "text", text: JSON.stringify(r, null, 2) }] });
      } catch (e) {
        return ok({ content: [{ type: "text", text: (e as Error).message }], isError: true });
      }
    }
    default:
      return erro(-32601, `Método não suportado: ${m.method}`);
  }
}

export function servirMcp(db = abrir()) {
  const out = (o: object) => process.stdout.write(JSON.stringify(o) + "\n");
  createInterface({ input: process.stdin }).on("line", (linha) => {
    if (!linha.trim()) return;
    let m: Msg;
    try {
      m = JSON.parse(linha);
    } catch {
      return out({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } });
    }
    const r = responder(db, m);
    if (r) out(r);
  });
}
