import { test } from "node:test";
import assert from "node:assert/strict";
import { abrir, type Prospect } from "../src/db.ts";
import { aplicar, trecho } from "../src/actions.ts";
import { filaAbordagem, filaReativacao, oQueFazer, preencher } from "../src/queue.ts";
import { lerFeed, recentes } from "../src/feeds.ts";

const novo = (db: ReturnType<typeof abrir>, o: Partial<Prospect> & { empresa: string }) =>
  Number(db.prepare("insert into prospects (empresa, faixa, fit, status, mensagem, pesquisar_mais) values (?,?,?,?,?,?)").run(o.empresa, o.faixa ?? "foco", o.fit ?? null, o.status ?? "identificado", o.mensagem ?? "1. CONVITE\nOi!\n\n2. APÓS O ACEITE\nObrigado!", o.pesquisar_mais ?? 0).lastInsertRowid);

test("fila: qualificado e foco primeiro, pula quem precisa de pesquisa", () => {
  const db = abrir(":memory:");
  novo(db, { empresa: "radar", faixa: "radar", fit: 99 });
  novo(db, { empresa: "foco", fit: 50 });
  novo(db, { empresa: "qualif", status: "qualificado", faixa: "radar" });
  novo(db, { empresa: "sem prova", pesquisar_mais: 1 });
  const fila = filaAbordagem(db.prepare("select * from prospects").all() as Prospect[]);
  assert.deepEqual(fila.map((p) => p.empresa), ["qualif", "foco", "radar"]);
});

test("ações: abordei muda a etapa e entra na reativação depois do prazo", () => {
  const db = abrir(":memory:");
  const id = novo(db, { empresa: "X" });
  const p = aplicar(db, id, "abordei", new Date("2026-11-28T12:00:00Z"))!;
  assert.equal(p.status, "abordado");
  assert.equal(filaReativacao([p], 2, Date.parse("2026-11-29T12:00:00Z")).length, 0);
  assert.equal(filaReativacao([p], 2, Date.parse("2026-11-30T13:00:00Z")).length, 1);
  assert.equal(trecho(p.mensagem, 2), "Obrigado!");
});

test("agendador: alerta só na janela e no intervalo; reativação uma vez por dia", () => {
  const r = { inicio: 8, fim: 20, intervaloMin: 20, horaReativacao: 9, fuso: "America/Sao_Paulo" };
  const t = Date.parse("2026-11-30T12:05:00Z"); // 09:05 em SP
  assert.equal(oQueFazer(t, r, {}).abordar, true);
  assert.equal(oQueFazer(t, r, { abordagem: t - 5 * 6e4 }).abordar, false);
  assert.equal(oQueFazer(t, r, {}).reativar, true);
  assert.equal(oQueFazer(t, r, { reativacao: "2026-11-30" }).reativar, false);
  assert.equal(oQueFazer(Date.parse("2026-11-30T02:00:00Z"), r, {}).abordar, false);
});

test("régua e feeds", () => {
  assert.equal(preencher("Oi, {nome}! Vi {gatilho}.", { nome: "Ana", gatilho: "a rodada" }), "Oi, Ana! Vi a rodada.");
  const xml = `<rss><item><title>A &amp; B captam</title><link>https://x.com/1</link><pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate></item><item><title>A &amp; B captam</title><link>https://y.com/1</link></item></rss>`;
  assert.equal(recentes(lerFeed(xml, "F"), Date.parse("2026-11-30T12:00:00Z")).length, 1);
});
