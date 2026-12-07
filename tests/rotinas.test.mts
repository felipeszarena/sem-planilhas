import { test } from "node:test";
import assert from "node:assert/strict";
import { atrasadasParaAvisar, cartao, lerAlerta, lerRotinas, planoDoAlerta, registrarEnvio, relogio, rotinasDevidas, situacaoDaRotina } from "../lib/rotinas.ts";
import type { Prospect } from "../lib/prospeccao.ts";

// Quinta, 03/12/2026 às 10h de Brasília = 13h UTC.
const quinta10h = Date.parse("2026-12-03T13:00:00Z");
const p = (o: Partial<Prospect>): Prospect => ({ id: "p1", created_at: "2026-12-01T00:00:00Z", empresa: "Acme", contato: "Ana Lima", cargo: "CEO", fato: "abriu filial", fato_em: null, fonte: "", fonte_url: "https://n.com/a", combina: "Cresceu", nota: 80, status: "fila", qualificada: false, adiada_ate: null, ultimo_toque: null, retomadas: 0, motivo: null, lead_id: null, anterior: null, email: null, linkedin: null, site: null, notas: [], icp: null, ...o });

test("relogio: dia, hora e data no fuso da pessoa", () => {
  assert.deepEqual(relogio(quinta10h), { dia: 4, hora: 10, data: "2026-12-03" });
  assert.deepEqual(relogio(Date.parse("2026-12-04T02:30:00Z")), { dia: 4, hora: 23, data: "2026-12-03" }, "2h30 UTC de sexta ainda é quinta em Brasília");
});

test("lerRotinas e lerAlerta: limpam e aplicam padrões", () => {
  const [r] = lerRotinas([{ hora: 99, dias: [9, 1, 1], quantas: 0, executor: "x" }, null]);
  assert.deepEqual({ ...r, id: undefined }, { id: undefined, icp: "geral", dias: [1], hora: 6, quantas: 20, executor: "api", ativa: true });
  const a = lerAlerta({ ativo: true, canal: "slack", inicio: 22, fim: 3, intervaloMin: 1 });
  assert.equal(a.canal, null);
  assert.equal(a.fim, 23);
  assert.equal(a.intervaloMin, 20);
});

test("rotinasDevidas: só a chave de API, no dia, depois da hora e uma vez por dia", () => {
  const rs = lerRotinas([
    { id: "a", hora: 6 },
    { id: "b", hora: 11 },
    { id: "c", hora: 6, executor: "maquina" },
    { id: "d", hora: 6, dias: [0] },
    { id: "e", hora: 6, ativa: false },
    { id: "f", hora: 8 },
  ]);
  assert.deepEqual(rotinasDevidas(rs, { f: "2026-12-03" }, quinta10h).map((r) => r.id), ["a"]);
});

test("planoDoAlerta: janela, intervalo, sem repetir e retomada uma vez por dia", () => {
  const cfg = lerAlerta({ ativo: true, canal: "telegram", inicio: 8, fim: 20, intervaloMin: 20, porAlerta: 2, horaRetomada: 9 });
  const fila = [p({ id: "1", nota: 90 }), p({ id: "2", nota: 80 }), p({ id: "3", nota: 70 })];
  const semResposta = p({ id: "r", status: "abordada", ultimo_toque: "2026-11-28T12:00:00Z" });
  const plano = planoDoAlerta(cfg, {}, [...fila, semResposta], quinta10h);
  assert.deepEqual(plano.abordar.map((x) => x.id), ["1", "2"]);
  assert.deepEqual(plano.retomar.map((x) => x.id), ["r"]);

  let estado = registrarEnvio({}, ["1", "2"], quinta10h, false);
  estado = registrarEnvio(estado, ["r"], quinta10h, true);
  assert.deepEqual(planoDoAlerta(cfg, estado, [...fila, semResposta], quinta10h + 5 * 60_000), { abordar: [], retomar: [] }, "antes do intervalo e já retomou hoje");
  assert.deepEqual(planoDoAlerta(cfg, estado, fila, quinta10h + 20 * 60_000).abordar.map((x) => x.id), ["3"], "não repete quem acabou de ir");
  assert.deepEqual(planoDoAlerta(cfg, {}, fila, Date.parse("2026-12-03T23:30:00Z")).abordar, [], "fora da janela");
  assert.deepEqual(planoDoAlerta({ ...cfg, ativo: false }, {}, fila, quinta10h).abordar, []);
  assert.deepEqual(planoDoAlerta(cfg, {}, fila, Date.parse("2026-12-06T13:00:00Z")).abordar, [], "domingo não é dia de alerta");
});

test("registrarEnvio: esquece envios antigos", () => {
  const e = registrarEnvio({ enviados: { velho: "2026-11-20T00:00:00Z" } }, ["novo"], quinta10h, false);
  assert.deepEqual(Object.keys(e.enviados!), ["novo"]);
  assert.equal(e.ultimo, new Date(quinta10h).toISOString());
});

test("cartao: mensagem pela abertura, ou a de retomada", () => {
  const c = cartao(p({}), "Oi, {nome}! Vi que a {empresa} {fato}.", false);
  assert.equal(c.titulo, "Abordar: Acme");
  assert.equal(c.mensagem, "Oi, Ana! Vi que a Acme abriu filial.");
  assert.ok(c.linhas.includes("Por que agora: a empresa abriu filial"));
  assert.match(cartao(p({}), "", true).mensagem, /^Oi, Ana! Voltando aqui/);
});

test("situacaoDaRotina: agendada, aguardando, rodou e atrasada (só a da máquina)", async () => {
  const { situacaoDaRotina, atrasadasParaAvisar } = await import("../lib/rotinas.ts");
  const [maq] = lerRotinas([{ id: "m", hora: 6, executor: "maquina" }]);
  const [api] = lerRotinas([{ id: "a", hora: 6 }]);
  const quinta7h = Date.parse("2026-12-03T10:00:00Z");
  assert.deepEqual(situacaoDaRotina(maq, {}, {}, Date.parse("2026-12-03T08:00:00Z")), { tipo: "agendada", hora: 6 });
  assert.deepEqual(situacaoDaRotina(maq, {}, {}, quinta7h), { tipo: "aguardando", ate: 8 });
  assert.deepEqual(situacaoDaRotina(maq, {}, {}, quinta10h), { tipo: "atrasada", desde: 6 });
  assert.deepEqual(situacaoDaRotina(api, {}, {}, quinta10h), { tipo: "aguardando", ate: 6 }, "a da API não fica atrasada: roda no próximo tique");
  assert.deepEqual(situacaoDaRotina(maq, { m: "2026-12-03" }, { m: "2026-12-03T09:05:00Z" }, quinta10h), { tipo: "rodou", em: "2026-12-03T09:05:00Z" });
  assert.deepEqual(situacaoDaRotina(maq, { m: "2026-12-02" }, {}, Date.parse("2026-12-06T13:00:00Z")), { tipo: "hoje-nao" }, "domingo");
  assert.deepEqual(situacaoDaRotina({ ...maq, ativa: false }, {}, {}, quinta10h), { tipo: "inativa" });
  assert.deepEqual(atrasadasParaAvisar([maq, api], {}, quinta10h).map((r) => r.id), ["m"]);
  assert.deepEqual(atrasadasParaAvisar([maq], { "aviso:m": "2026-12-03" }, quinta10h), [], "avisa uma vez por dia");
});

test("situacaoDaRotina: respeita o fuso", async () => {
  const { situacaoDaRotina, fusoValido } = await import("../lib/rotinas.ts");
  const [maq] = lerRotinas([{ id: "m", hora: 6, executor: "maquina" }]);
  // 10h UTC: 7h em Brasília (aguardando), 10h em Lisboa (atrasada).
  const t = Date.parse("2026-12-03T10:00:00Z");
  assert.equal(situacaoDaRotina(maq, {}, {}, t, "America/Sao_Paulo").tipo, "aguardando");
  assert.equal(situacaoDaRotina(maq, {}, {}, t, "Europe/Lisbon").tipo, "atrasada");
  assert.equal(fusoValido("Europe/Lisbon"), true);
  assert.equal(fusoValido("Marte/Base"), false);
});

test("rotina da máquina criada hoje depois da hora não aparece como atrasada", () => {
  const agora = Date.parse("2026-12-07T16:00:00Z"); // 13h em São Paulo, segunda
  const base = { id: "r1", icp: "geral", dias: [1, 2, 3, 4, 5], hora: 6, quantas: 10, executor: "maquina" as const, ativa: true };
  assert.equal(situacaoDaRotina({ ...base, criada_em: "2026-12-07T15:30:00Z" }, {}, {}, agora).tipo, "amanha");
  assert.equal(situacaoDaRotina({ ...base, criada_em: "2026-12-06T12:00:00Z" }, {}, {}, agora).tipo, "atrasada");
  assert.equal(situacaoDaRotina(base, {}, {}, agora).tipo, "atrasada");
  assert.equal(atrasadasParaAvisar([{ ...base, criada_em: "2026-12-07T15:30:00Z" }], {}, agora).length, 0);
});
