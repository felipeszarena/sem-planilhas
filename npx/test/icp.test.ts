import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { briefDaPesquisa, configDoIcp, type Config } from "../src/config.ts";
import { abrir } from "../src/db.ts";
import { pesquisar } from "../src/research.ts";

const base: Config = {
  negocio: { nome: "Estúdio X", oferta: "marca", clienteIdeal: "founders de tecnologia", sinal: "captou", foraDoPerfil: "varejo", fontes: ["Portal A"], idioma: "pt-BR" },
  icps: [{ id: "games", nome: "Games indie", clienteIdeal: "estúdios indie com edital", fontes: ["SPCine"], convite: "Oi, {nome}! Vi {gatilho}. Jogo também." }],
  faixas: { foco: "f", radar: "r" },
  regua: { convite: "Oi, {nome}! Vi {gatilho}.", posAceite: "Obrigado, {nome}. {pergunta}", followUp: "Oi, {nome}: {pergunta}" },
  voce: { nome: "Eu", frase: "faço marca" },
  ritmo: { metaDiaria: 10, pesquisaPorDia: 10, inicio: 8, fim: 20, intervaloMin: 20, porAlerta: 2, horaReativacao: 9, diasParaReativar: 2, fuso: "America/Sao_Paulo" },
  canais: [],
  clipping: { ativo: false, hora: 7, feeds: [] },
};

test("configDoIcp: geral sem ICP, recorte com ICP, erro claro para ICP desconhecido", () => {
  assert.equal(configDoIcp(base).cfg, base);
  assert.equal(configDoIcp(base, "geral").icp, null);
  const { cfg, icp } = configDoIcp(base, "games");
  assert.equal(icp!.nome, "Games indie");
  assert.match(cfg.negocio.clienteIdeal, /^estúdios indie com edital \(recorte "Games indie" de: founders de tecnologia\)$/);
  assert.equal(cfg.negocio.sinal, "captou"); // herdado
  assert.deepEqual(cfg.negocio.fontes, ["SPCine"]);
  assert.equal(cfg.regua.convite, "Oi, {nome}! Vi {gatilho}. Jogo também.");
  assert.throws(() => configDoIcp(base, "nada"), /ICP "nada" não existe\. Disponíveis: games/);
  assert.match(briefDaPesquisa(base, "games"), /^Pesquisa do ICP "Games indie"/);
});

test("pesquisar com ICP: usa o recorte no pedido e marca as empresas com o ICP", async () => {
  const rss = `<rss><channel><item><title>Estúdio Alfa ganha edital</title><link>http://x/alfa</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;
  const srv = createServer((_q, r) => r.end(rss)).listen(0);
  const porta = (srv.address() as { port: number }).port;
  try {
    const cfg: Config = { ...base, icps: [{ ...base.icps![0], feeds: [{ nome: "Local", url: `http://127.0.0.1:${porta}/` }] }] };
    const db = abrir(":memory:");
    let prompt = "";
    const r = await pesquisar(db, cfg, Date.now(), async (p) => {
      prompt = p;
      return JSON.stringify({ prospects: [{ empresa: "Estúdio Alfa", faixa: "foco", fit: 80, gatilho: "ganhou o edital", gatilho_url: "http://x/alfa", contato: "Rui Dev", pergunta: "Como foi?" }] });
    }, "games");
    assert.equal(r.icp, "Games indie");
    assert.equal(r.novos, 1);
    assert.match(prompt, /recorte "Games indie"/);
    assert.match(prompt, /Sinal de que precisa agora: captou/);
    const p = db.prepare("select icp, fonte, mensagem, pesquisar_mais from prospects").get() as Record<string, unknown>;
    assert.equal(p.icp, "games");
    assert.match(String(p.fonte), /^Pesquisa Games indie · /);
    assert.match(String(p.mensagem), /Jogo também\./);
    assert.equal(p.pesquisar_mais, 0);
  } finally {
    srv.close();
  }
});

test("mcp: brief por ICP, prospect marcado e filtro por ICP", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sp-icp-"));
  writeFileSync(join(dir, "sem-planilhas.config.json"), JSON.stringify(base));
  const antes = process.cwd();
  process.chdir(dir);
  t.after(() => process.chdir(antes));
  const { responder } = await import("../src/mcp.ts");
  const db = abrir(":memory:");
  const chamar = (name: string, args: object = {}) => {
    const r = responder(db, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) as any;
    return { erro: Boolean(r.result.isError), dados: r.result.isError ? r.result.content[0].text : JSON.parse(r.result.content[0].text) };
  };
  assert.match(chamar("brief_da_pesquisa", { icp: "games" }).dados.brief, /Games indie/);
  assert.deepEqual(chamar("status").dados.icps, [{ id: "games", nome: "Games indie" }]);
  assert.match(chamar("adicionar_prospect", { empresa: "Beta", icp: "nada" }).dados, /não existe/);
  chamar("adicionar_prospect", { empresa: "Beta", icp: "games", gatilho: "lançou demo", gatilho_url: "http://x/b", contato: "Ana" });
  chamar("adicionar_prospect", { empresa: "Gama", gatilho_url: "http://x/g" });
  assert.deepEqual(chamar("listar_prospects", { icp: "games" }).dados.map((p: any) => p.empresa), ["Beta"]);
  assert.deepEqual(chamar("listar_prospects", { icp: "geral" }).dados.map((p: any) => p.empresa), ["Gama"]);
  const fila = chamar("fila_do_dia").dados;
  assert.match(fila.find((p: any) => p.empresa === "Beta").mensagem, /Jogo também\./);
});
