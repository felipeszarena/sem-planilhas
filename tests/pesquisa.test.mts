import { test } from "node:test";
import assert from "node:assert/strict";
import { lerAchados, lerFeed, pesquisar, promptBuscas, recentes, urlNoticias } from "../lib/pesquisa.ts";
import { lerIcps } from "../lib/icp.ts";
import { lerPerfil } from "../lib/prospeccao.ts";

const agora = Date.parse("2026-12-05T12:00:00Z");
const rss = (itens: [string, string, string][]) => `<rss><channel>${itens.map(([t, l, d]) => `<item><title><![CDATA[${t}]]></title><link>${l}</link><pubDate>${d}</pubDate><source url="x">Portal X</source></item>`).join("")}</channel></rss>`;
const geral = lerPerfil({ vende: "Marca para startups", bom: "Startups saindo do MVP", ruim: "Varejo", sinal: "Captou ou lançou", onde: "Portais de startups" });

test("lerFeed e recentes: tira repetidas e antigas", () => {
  const ms = lerFeed(rss([["Alfa capta R$ 2 mi", "https://n.com/a", "Thu, 03 Dec 2026 10:00:00 GMT"], ["Alfa capta R$ 2 mi", "https://n.com/a2", "Thu, 03 Dec 2026 10:00:00 GMT"], ["Velha", "https://n.com/v", "Mon, 01 Sep 2026 10:00:00 GMT"]]), "Google");
  assert.equal(ms[0].fonte, "Portal X");
  assert.deepEqual(recentes(ms, agora).map((m) => m.link), ["https://n.com/a"]);
  assert.match(urlNoticias("startup capta seed"), /^https:\/\/news\.google\.com\/rss\/search\?q=startup%20capta%20seed%20when%3A14d/);
  assert.match(promptBuscas(geral), /Captou ou lançou/);
});

test("lerAchados: regra de prova, sem repetir e nota no intervalo", () => {
  const ms = lerFeed(rss([["Alfa capta", "https://n.com/a", "Thu, 03 Dec 2026 10:00:00 GMT"]]), "G");
  const resposta = JSON.stringify({ empresas: [
    { empresa: "Alfa", fato: "captou R$ 2 milhões.", link: "https://n.com/a", nota: 140, contato: "Ana" },
    { empresa: "Inventada", fato: "existe", link: "https://inventado.com" },
    { empresa: "Beta", fato: "lançou", link: "https://n.com/a" },
    { empresa: "alfa", fato: "de novo", link: "https://n.com/a" },
  ] });
  const novas = lerAchados("```json\n" + resposta + "\n```", ms, new Set(["nome:beta"]), "games", agora);
  assert.deepEqual(novas.map((n) => n.empresa), ["Alfa"]);
  assert.equal(novas[0].fato, "captou R$ 2 milhões");
  assert.equal(novas[0].nota, 100);
  assert.equal(novas[0].fonte_url, "https://n.com/a");
  assert.equal(novas[0].icp, "games");
  assert.equal(novas[0].fato_em, "2026-12-03T10:00:00.000Z");
});

test("pesquisar: usa o recorte do ICP nas buscas e devolve só empresas com prova", async () => {
  const [icp] = lerIcps([{ nome: "Games", quem: "Estúdios indie com edital", sinal: "Ganhou edital" }]);
  const pedidos: string[] = [];
  const gerar = async (p: string) => {
    pedidos.push(p);
    return pedidos.length === 1 ? JSON.stringify({ buscas: ["estúdio games edital", "jogo indie publisher"] }) : JSON.stringify({ empresas: [{ empresa: "Pixel Bravo", fato: "ganhou o edital", link: "https://n.com/p", nota: 82 }] });
  };
  const urls: string[] = [];
  const buscar = async (u: string) => { urls.push(u); return rss([["Pixel Bravo ganha edital", "https://n.com/p", "Fri, 04 Dec 2026 10:00:00 GMT"]]); };
  const r = await pesquisar({ geral, icp, gerar, buscar, existentes: new Set(), agora });
  assert.match(pedidos[0], /recorte “Games”/);
  assert.match(pedidos[0], /Ganhou edital/);
  assert.equal(urls.length, 2);
  assert.equal(r.lidas, 1);
  assert.deepEqual(r.novas.map((n) => [n.empresa, n.icp]), [["Pixel Bravo", "games"]]);
});

test("pesquisar: falha clara quando a IA não devolve buscas", async () => {
  await assert.rejects(pesquisar({ geral, icp: null, gerar: async () => '{"buscas": []}', buscar: async () => "", existentes: new Set(), agora }), /não devolveu buscas/);
});
