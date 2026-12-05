import { configDoIcp, type Config } from "./config.ts";
import type { DB } from "./db.ts";
import { coletar, recentes } from "./feeds.ts";
import { extrairJson, gerar } from "./llm.ts";
import { preencher } from "./queue.ts";

type Achado = { empresa: string; site?: string; contato?: string; cargo?: string; linkedin?: string; faixa: "foco" | "radar"; fit?: number; gatilho: string; gatilho_url: string; pergunta?: string };

/**
 * Pesquisa diária: as matérias reais dos feeds (sem IA) + o modelo escolhe
 * quem bate com o cliente ideal. O link da matéria é a prova do gatilho;
 * o modelo não pode inventar empresa que não esteja na lista.
 */
/** A régua preenchida para um prospect: convite, pós-aceite e follow-up. */
export function montarMensagem(cfg: Config, a: { empresa: string; contato?: string | null; gatilho?: string | null; pergunta?: string | null }): string {
  const v = { nome: a.contato?.split(" ")[0] ?? "", gatilho: a.gatilho, empresa: a.empresa, seu_nome: cfg.voce.nome, sua_frase: cfg.voce.frase, pergunta: a.pergunta ?? "" };
  return [`1. CONVITE\n${preencher(cfg.regua.convite, v)}`, `2. APÓS O ACEITE\n${preencher(cfg.regua.posAceite, v)}`, `3. FOLLOW-UP\n${preencher(cfg.regua.followUp, v)}`].join("\n\n");
}

export async function pesquisar(db: DB, geral: Config, agora = Date.now(), gerarTexto: (prompt: string) => Promise<string> = (pr) => gerar(pr, { json: true }), icpId?: string | null) {
  const { cfg, icp } = configDoIcp(geral, icpId);
  const feeds = [...cfg.clipping.feeds];
  const { materias, falhas } = await coletar(feeds);
  const lista = recentes(materias, agora, 72).slice(0, 200);
  if (!lista.length) return { novos: 0, lidas: 0, falhas };

  const prompt = `Você faz prospecção para: ${cfg.negocio.nome} — ${cfg.negocio.oferta}.
Cliente ideal: ${cfg.negocio.clienteIdeal}
${cfg.negocio.sinal ? `Sinal de que precisa agora: ${cfg.negocio.sinal}\n` : ""}Fora do perfil: ${cfg.negocio.foraDoPerfil}
Faixas: foco = ${cfg.faixas.foco}; radar = ${cfg.faixas.radar}.

Das matérias abaixo, liste as empresas que são cliente ideal (foco) ou radar. Use SÓ o que está nas matérias: não invente empresa, valor, pessoa nem link.
Para cada uma devolva: empresa, site (se a matéria disser), contato e cargo (founder/CEO citado na matéria, se houver), faixa, fit (0-100), gatilho (o fato da matéria, com data se houver), gatilho_url (o link EXATO da matéria) e pergunta (uma pergunta curta e específica para abrir conversa sobre esse fato, em ${cfg.negocio.idioma}).
Responda só com um JSON: {"prospects": [...]}. No máximo ${cfg.ritmo.pesquisaPorDia}.

Matérias:
${lista.map((m, i) => `${i + 1}. ${m.titulo} — ${m.fonte} — ${m.link}${m.resumo ? ` — ${m.resumo.slice(0, 200)}` : ""}`).join("\n")}`;

  const { prospects = [] } = extrairJson<{ prospects: Achado[] }>(await gerarTexto(prompt));
  const links = new Set(lista.map((m) => m.link));
  const ins = db.prepare(`insert or ignore into prospects (empresa, site, contato, cargo, linkedin, faixa, fit, gatilho, gatilho_url, fonte, mensagem, pesquisar_mais, icp) values (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const existe = db.prepare("select 1 from prospects where lower(empresa) = lower(?)");
  const fonte = `Pesquisa${icp ? ` ${icp.nome}` : ""} · ${new Date(agora).toLocaleDateString("en-CA", { timeZone: cfg.ritmo.fuso })}`;
  let novos = 0;
  for (const a of prospects) {
    if (!a.empresa || existe.get(a.empresa)) continue;
    // Regra de prova: gatilho precisa apontar para uma matéria que foi lida.
    const provado = Boolean(a.gatilho_url && links.has(a.gatilho_url));
    const mensagem = montarMensagem(cfg, a);
    const r = ins.run(a.empresa, a.site?.replace(/^https?:\/\//, "").replace(/\/$/, "") || null, a.contato ?? null, a.cargo ?? null, a.linkedin ?? null, a.faixa === "radar" ? "radar" : "foco", a.fit ?? null, a.gatilho ?? null, a.gatilho_url ?? null, fonte, mensagem, provado ? 0 : 1, icp?.id ?? null);
    novos += Number(r.changes);
  }
  db.prepare("insert into execucoes (tipo, detalhe) values ('pesquisa', ?)").run(JSON.stringify({ icp: icp?.id ?? null, lidas: lista.length, achados: prospects.length, novos, falhas }));
  return { icp: icp?.nome ?? "geral", novos, lidas: lista.length, achados: prospects.length, falhas };
}
