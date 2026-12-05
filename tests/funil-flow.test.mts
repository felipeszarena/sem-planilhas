import { test } from "node:test";
import assert from "node:assert/strict";
import { modeloDoFunil } from "../lib/funil-flow.ts";
import { funilDoTipo } from "../lib/funil.ts";

const f = funilDoTipo("servicos"); // novo, contato, proposta, negociacao
type Leads = Parameters<typeof modeloDoFunil>[1];
type Ativ = Parameters<typeof modeloDoFunil>[3];
const lead = (id: string, stage: string, source = "site", pos_venda: string | null = null) => ({ id, stage, source, pos_venda }) as Leads[number];
const passa = (lead_id: string, dia: number, to_stage: string, kind = "stage") =>
  ({ lead_id, created_at: new Date(Date.UTC(2026, 0, 1) + dia * 864e5).toISOString(), kind, from_stage: null, to_stage }) as Ativ[number];

const leads = [
  lead("1", "novo"), lead("2", "sumiu"), lead("3", "proposta", "indicacao"),
  lead("4", "ganho", "indicacao"), lead("5", "ganho", "site", "entrega"), lead("6", "ganho", "site", "nao-existe"),
  lead("7", "perdido", "indicacao"),
];

test("chegaram, agora e taxa; perdidos fora", () => {
  const m = modeloDoFunil(f, leads, [], []);
  assert.deepEqual(m.etapas.map((e) => e.id), ["novo", "contato", "proposta", "negociacao", "ganho"]);
  assert.deepEqual(m.etapas.map((e) => e.agora), [2, 0, 1, 0, 3]);
  assert.deepEqual(m.etapas.map((e) => e.chegaram), [6, 4, 4, 3, 3]);
  assert.deepEqual(m.etapas.map((e) => e.taxa), [null, 4 / 6, 1, 3 / 4, 1]);
  assert.equal(m.perdidos, 1);
  assert.equal(m.indicacoes, 2);
  assert.deepEqual(m.origens, [{ key: "site", total: 4, ganhos: 2 }, { key: "indicacao", total: 2, ganhos: 1 }]);
});

test("pós-venda: só ganhos; sem fase ou fase inexistente cai na primeira", () => {
  const m = modeloDoFunil(f, [...leads, lead("8", "novo", "site", "entrega")], [], []);
  assert.deepEqual(m.posVenda.map((p) => p.n), [2, 1, 0, 0, 0, 0]);
});

test("dias na fase: média das passagens completas, em qualquer ordem de entrada", () => {
  const m = modeloDoFunil(f, leads, [], [
    passa("1", 3, "proposta"), passa("1", 0, "contato"),
    passa("2", 10, "contato"), passa("2", 14, "ganho"),
    passa("3", 0, "negociacao"),
    passa("2", 11, "x", "note"),
  ]);
  assert.deepEqual(m.etapas.map((e) => e.dias), [null, 3.5, null, null, null]);
  assert.equal(m.passagens, 5);
});

test("prospecção: acumulado e nomes personalizados", () => {
  const ps = (["fila", "abordada", "respondeu", "lead", "encerrada"] as const).map((status) => ({ status }));
  const m = modeloDoFunil({ ...f, prospeccao: { fila: "Lista" } }, [], ps, []);
  assert.deepEqual(m.prospeccao.map((p) => p.n), [1, 3, 2, 1]);
  assert.deepEqual(m.prospeccao.map((p) => p.nome), ["Lista", "Abordada", "Respondeu", "Virou lead"]);
});

test("sem leads: zeros, sem taxa nem dias", () => {
  const m = modeloDoFunil(f, [], [], []);
  assert.ok(m.etapas.every((e) => e.agora === 0 && e.chegaram === 0 && e.taxa === null && e.dias === null));
  assert.ok(m.posVenda.every((p) => p.n === 0));
  assert.deepEqual([m.origens, m.indicacoes, m.perdidos, m.passagens], [[], 0, 0, 0]);
});
