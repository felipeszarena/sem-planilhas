import { test } from "node:test";
import assert from "node:assert/strict";
import { briefDaPesquisa, faltaNoIcp, lerIcps, MAX_ICPS, perfilDaPesquisa } from "../lib/icp.ts";
import { exemplosDoIcp, icpsDeArquivo, lerPerfil } from "../lib/prospeccao.ts";

const geral = lerPerfil({ vende: "Marca e produto", bom: "Founders de tecnologia", ruim: "Varejo", sinal: "Captou ou lançou", onde: "Startups.com.br", abertura: "Oi, {nome}! Vi que a {empresa} {fato}." });

test("lerIcps: limpa, cria id, não repete e respeita o limite", () => {
  const icps = lerIcps([
    { nome: "SaaS pós-seed", quem: "SaaS B2B que captou seed" },
    { nome: "SaaS pós-seed", quem: "outro" },
    { nome: "", quem: "sem nome" },
    "lixo",
    { nome: "Games", clienteIdeal: "Estúdio indie", fontes: ["SPCine", "BIG Festival"], convite: "Oi, {nome}! Vi {gatilho}." },
    { id: "geral", nome: "Tenta usar o id reservado", quem: "x" },
  ]);
  assert.deepEqual(icps.map((i) => i.id), ["saas-pos-seed", "saas-pos-seed-2", "games", "geral-2"]);
  assert.equal(icps[2].quem, "Estúdio indie");
  assert.equal(icps[2].onde, "SPCine. BIG Festival");
  assert.equal(icps[2].abertura, "Oi, {nome}! Vi que a {empresa} {fato}.");
  assert.equal(lerIcps(Array.from({ length: 20 }, (_, i) => ({ nome: `I${i}`, quem: "x" }))).length, MAX_ICPS);
  assert.deepEqual(lerIcps("nada"), []);
});

test("faltaNoIcp: nome e quem procurar são obrigatórios", () => {
  assert.match(faltaNoIcp({ id: "a", nome: "", quem: "x", sinal: "", onde: "", abertura: "" })!, /nome/);
  assert.match(faltaNoIcp({ id: "a", nome: "A", quem: " ", sinal: "", onde: "", abertura: "" })!, /quem procurar/);
  assert.equal(faltaNoIcp({ id: "a", nome: "A", quem: "x", sinal: "", onde: "", abertura: "" }), null);
});

test("perfilDaPesquisa: geral sem ICP; ICP estreita e herda o que ficou vazio", () => {
  assert.deepEqual(perfilDaPesquisa(geral, null), geral);
  const [icp] = lerIcps([{ nome: "Games", quem: "Estúdio indie com edital", onde: "SPCine" }]);
  const p = perfilDaPesquisa(geral, icp);
  assert.match(p.bom, /^Estúdio indie com edital \(recorte “Games” de: Founders de tecnologia\)$/);
  assert.equal(p.onde, "SPCine");
  assert.equal(p.sinal, geral.sinal);
  assert.equal(p.abertura, geral.abertura);
  assert.equal(p.ruim, geral.ruim);
  const b = briefDaPesquisa(geral, icp);
  assert.match(b, /Pesquisa do ICP “Games”/);
  assert.match(b, /Regra de prova/);
  assert.match(briefDaPesquisa(geral, null), /^Pesquisa geral\./);
});

test("exemplosDoIcp: marca o ICP e não repete quem já está na base", () => {
  const [icp] = lerIcps([{ nome: "Games", quem: "Estúdio indie" }]);
  const a = exemplosDoIcp(Date.parse("2026-12-01"), icp, new Set());
  assert.equal(a.length, 3);
  assert.ok(a.every((p) => p.icp === "games" && p.status === "fila"));
  const b = exemplosDoIcp(Date.parse("2026-12-01"), icp, new Set(a.map((p) => p.empresa)));
  assert.ok(b.every((p) => !a.some((x) => x.empresa === p.empresa)));
});

test("icpsDeArquivo: lê do topo ou de dentro do perfil", () => {
  assert.equal(icpsDeArquivo({ icps: [{ nome: "A", quem: "x" }] }).length, 1);
  assert.equal(icpsDeArquivo({ perfil: { icps: [{ nome: "B", quem: "y" }] } })[0].id, "b");
  assert.deepEqual(icpsDeArquivo({}), []);
});
