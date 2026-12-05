import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TIPOS, MAX_FASES, POS_VENDA_PADRAO, funilDoTipo, sanitizarFunil, lerFunil, faseDoLead, destinoDoGatilho,
  comFunil, reordenar, sugerirDestinos, type Fase, type Funil,
} from "../lib/funil.ts";

const fase = (id: string, nome: string, chance = 10, gatilho: Fase["gatilho"] = null): Fase => ({ id, nome, chance, cor: "azul", gatilho });
const funil = (fases: Fase[]): Funil => ({ ...funilDoTipo("branco"), fases });
const base = funil([fase("a", "A", 10), fase("b", "B", 40, "proposta_enviada"), fase("c", "C", 70, "proposta_aceita"), fase("d", "D", 90)]);
const unicos = (xs: unknown[]) => assert.equal(new Set(xs).size, xs.length, String(xs));

test("TIPOS: cada um passa em sanitizarFunil sem mudar; ids e gatilhos sem repetição", () => {
  unicos(TIPOS.map((t) => t.key));
  for (const t of TIPOS) {
    const f = funilDoTipo(t.key);
    assert.equal(f.tipo, t.key);
    assert.deepEqual(sanitizarFunil(f), f, t.key);
    unicos(f.fases.map((x) => x.id));
    unicos(f.fases.flatMap((x) => (x.gatilho ? [x.gatilho] : [])));
    unicos(f.posVenda.map((x) => x.id));
    assert.ok(f.fases.every((x) => x.cor), t.key);
  }
});

test("lerFunil: salvo, vazio e stage_labels antigos", () => {
  const salvo = funilDoTipo("rapida");
  assert.deepEqual(lerFunil({ funil: salvo, stage_labels: { ganho: "ignorado" } }), salvo);
  assert.deepEqual(lerFunil({}), funilDoTipo("servicos"));
  assert.deepEqual(lerFunil({ funil: null, stage_labels: null }), funilDoTipo("servicos"));
  const f = lerFunil({ funil: { fases: [] }, stage_labels: { novo: "Chegou", negociacao: "", ganho: "Fechado", perdido: "Foi" } });
  assert.deepEqual(f.fases.map((x) => x.id), ["novo", "contato", "proposta", "negociacao"]);
  assert.deepEqual(f.fases.map((x) => x.nome), ["Chegou", "Em contato", "Proposta enviada", "Negociação"]);
  assert.equal(f.ganho, "Fechado");
  assert.equal(f.perdido, "Foi");
});

test("sanitizarFunil: nenhuma fase válida → null", () => {
  for (const lixo of [null, undefined, 1, "x", [], {}, { fases: "x" }, { fases: [] }, { fases: [null, 3, "a", {}, { id: "a", nome: "  " }, { id: "ganho", nome: "G" }, { id: "perdido", nome: "P" }, { id: "com espaço", nome: "X" }] }])
    assert.equal(sanitizarFunil(lixo), null, JSON.stringify(lixo));
});

test("sanitizarFunil: id repetido ou reservado, nome vazio, chance e gatilho", () => {
  const f = sanitizarFunil({
    tipo: "inventado", extra: 1, ganho: "  ", perdido: 7,
    fases: [
      null,
      { id: "a", nome: " A ", chance: 150, cor: "rosa", gatilho: "proposta_enviada", x: 1 },
      { id: "a", nome: "repetido" },
      { id: "ganho", nome: "reservado" },
      { id: "v", nome: "" },
      { id: "b", nome: "B", chance: -5, gatilho: "proposta_enviada" },
      { id: "c", nome: "C", chance: 33.6, gatilho: "xis" },
      { id: "d", nome: "D".repeat(99), chance: NaN },
      { id: "e", nome: "E", chance: "80" },
    ],
    posVenda: [{ id: "p", nome: "P" }, { id: "p", nome: "Q" }, { id: "q", nome: "" }],
    prospeccao: { fila: " Lista ", abordada: "", xis: "y" },
  })!;
  assert.deepEqual(f.fases.map((x) => x.id), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(f.fases[0], { id: "a", nome: "A", chance: 100, cor: "cinza", gatilho: "proposta_enviada" });
  assert.deepEqual(f.fases.map((x) => x.chance), [100, 0, 34, 0, 0]);
  assert.deepEqual(f.fases.map((x) => x.gatilho), ["proposta_enviada", null, null, null, null]);
  assert.equal(f.fases[3].nome.length, 40);
  assert.deepEqual([f.tipo, f.ganho, f.perdido], ["branco", "Ganho", "Perdido"]);
  assert.deepEqual(f.posVenda, [{ id: "p", nome: "P" }]);
  assert.deepEqual(f.prospeccao, { fila: "Lista" });
});

test("sanitizarFunil: corta em MAX_FASES; sem posVenda usa o padrão", () => {
  const muitas = Array.from({ length: MAX_FASES + 5 }, (_, i) => ({ id: `f${i}`, nome: `F${i}` }));
  const f = sanitizarFunil({ fases: muitas })!;
  assert.equal(f.fases.length, MAX_FASES);
  assert.deepEqual(f.posVenda, POS_VENDA_PADRAO);
});

test("faseDoLead: fase que não existe cai na primeira", () => {
  assert.equal(faseDoLead(base, "c"), "c");
  assert.equal(faseDoLead(base, "ganho"), "ganho");
  assert.equal(faseDoLead(base, "perdido"), "perdido");
  assert.equal(faseDoLead(base, "sumiu"), "a");
  assert.equal(faseDoLead(base, ""), "a");
});

test("destinoDoGatilho: só para a frente; ganho e perdido ficam", () => {
  assert.equal(destinoDoGatilho(base, "a", "proposta_enviada"), "b");
  assert.equal(destinoDoGatilho(base, "sumiu", "proposta_aceita"), "c");
  assert.equal(destinoDoGatilho(base, "b", "proposta_enviada"), null);
  assert.equal(destinoDoGatilho(base, "d", "proposta_aceita"), null);
  for (const s of ["ganho", "perdido"]) assert.equal(destinoDoGatilho(base, s, "proposta_aceita"), null, s);
  assert.equal(destinoDoGatilho(funil([fase("a", "A")]), "a", "proposta_enviada"), null);
});

test("comFunil: chance da fase só quando o lead não tem", () => {
  const r = comFunil([
    { stage: "b" }, { stage: "b", probabilidade: null }, { stage: "b", probabilidade: 0 }, { stage: "c", probabilidade: 5 },
    { stage: "sumiu" }, { stage: "ganho" },
  ] as { stage: string; probabilidade?: number | null }[], base);
  assert.deepEqual(r.map((x) => x.probabilidade), [40, 40, 0, 5, 10, null]);
  assert.equal(r[4].stage, "a");
});

test("reordenar: limites, sem mexer no original", () => {
  const xs = [1, 2, 3];
  assert.deepEqual(reordenar(xs, 0, 2), [2, 3, 1]);
  assert.deepEqual(reordenar(xs, 2, 0), [3, 1, 2]);
  assert.deepEqual(reordenar(xs, 0, 99), [2, 3, 1]);
  assert.deepEqual(reordenar(xs, 2, -9), [3, 1, 2]);
  assert.deepEqual(reordenar(xs, -1, 0), [1, 2, 3]);
  assert.deepEqual(reordenar(xs, 3, 0), [1, 2, 3]);
  assert.deepEqual(reordenar([], 0, 0), []);
  assert.deepEqual(xs, [1, 2, 3]);
});

test("sugerirDestinos: id fica; nome, depois gatilho, depois chance", () => {
  const de = funil([
    fase("fica", "Fica"),
    fase("n", "REUNIÃO", 90, "proposta_enviada"),
    fase("g", "Outra", 5, "proposta_aceita"),
    fase("c", "Mais uma", 62),
  ]);
  const para = funil([fase("fica", "Novo nome", 1), fase("x", "reunião", 10), fase("y", "Y", 30, "proposta_enviada"), fase("z", "Z", 60, "proposta_aceita")]);
  assert.deepEqual(sugerirDestinos(de, para), { n: "x", g: "z", c: "z" });
  assert.deepEqual(sugerirDestinos(de, de), {});
});
