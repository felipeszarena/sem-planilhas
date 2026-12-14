import { test } from "node:test";
import assert from "node:assert/strict";
import { capacidadeDoAlerta, dividirMeta, faltamAbordar, faltamPesquisar, lerMeta, progressoDoDia } from "../lib/meta.ts";
import { ALERTA_PADRAO, lerRotinas, planoDoAlerta } from "../lib/rotinas.ts";
import { icpOrganizadoDeExemplo, lerIcpOrganizado, pedidoOrganizarIcp } from "../lib/icp-ia.ts";
import type { Prospect } from "../lib/prospeccao.ts";

const agora = Date.parse("2026-12-14T15:00:00Z"); // segunda, 12h em Brasília
const p = (o: Partial<Prospect>): Prospect => ({ id: Math.random().toString(36).slice(2), created_at: "2026-12-14T13:00:00Z", empresa: "Acme", contato: "Ana", cargo: "CEO", fato: "abriu filial", fato_em: null, fonte: "", fonte_url: "https://n.com/a", combina: "", nota: 80, status: "fila", qualificada: false, adiada_ate: null, ultimo_toque: null, retomadas: 0, motivo: null, lead_id: null, anterior: null, email: null, linkedin: null, site: null, notas: [], icp: null, ...o });

test("lerMeta: padrão 40, entre 5 e 100", () => {
  assert.equal(lerMeta(undefined), 40);
  assert.equal(lerMeta(60), 60);
  assert.equal(lerMeta(3), 40);
  assert.equal(lerMeta(500), 40);
});

test("progressoDoDia conta no fuso da pessoa", () => {
  const ps = [
    p({}),
    p({ created_at: "2026-12-14T02:00:00Z" }), // 23h do dia 13 em Brasília: não conta
    p({ status: "abordada", created_at: "2026-12-10T12:00:00Z", ultimo_toque: "2026-12-14T14:00:00Z" }),
    p({ status: "abordada", created_at: "2026-12-10T12:00:00Z", ultimo_toque: "2026-12-13T14:00:00Z" }),
  ];
  assert.deepEqual(progressoDoDia(ps, agora), { pesquisadas: 1, abordadas: 1 });
  assert.equal(faltamPesquisar(40, { pesquisadas: 38, abordadas: 0 }), 2);
  assert.equal(faltamAbordar(40, { pesquisadas: 0, abordadas: 45 }), 0);
});

test("dividirMeta reparte entre as ativas e não mexe nas pausadas", () => {
  const rs = lerRotinas([{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d", ativa: false, quantas: 7 }]);
  assert.deepEqual(dividirMeta(40, rs).map((r) => r.quantas), [14, 13, 13, 7]);
  assert.equal(lerRotinas([{ quantas: 80 }])[0].quantas, 80, "rotina aceita até 100");
});

test("alerta respeita o que falta da meta", () => {
  const cfg = { ...ALERTA_PADRAO, ativo: true, canal: "telegram" as const, porAlerta: 3 };
  const fila = [p({}), p({}), p({})];
  assert.equal(planoDoAlerta(cfg, {}, fila, agora).abordar.length, 3);
  assert.equal(planoDoAlerta(cfg, {}, fila, agora, undefined, 1).abordar.length, 1);
  assert.equal(planoDoAlerta(cfg, {}, fila, agora, undefined, 0).abordar.length, 0);
  assert.equal(capacidadeDoAlerta(ALERTA_PADRAO), 72);
});

test("ICP pela IA: pedido traz a metodologia e a resposta vira perfil + ICPs", () => {
  const pedido = pedidoOrganizarIcp("Faço identidade visual para empresas que cresceram e a marca ficou para trás.");
  assert.match(pedido, /sinal/);
  assert.match(pedido, /\{nome\}, \{empresa\} e \{fato\}/);
  const resposta = 'Claro! ```json\n{"perfil":{"vende":"Marca","bom":"Empresas em expansão","ruim":"Quem quer só logo","sinal":"Abriu filial","onde":"LinkedIn","abertura":"Oi, {nome}!","icps":[{"nome":"Saúde","quem":"Clínicas"},{"nome":"Saúde","quem":"Labs"}]}}\n```';
  const r = lerIcpOrganizado(resposta);
  assert.ok(r);
  assert.equal(r.perfil.sinal, "Abriu filial");
  assert.deepEqual(r.icps.map((i) => i.id), ["saude", "saude-2"]);
  assert.equal(lerIcpOrganizado("não sei"), null);
  assert.equal(icpOrganizadoDeExemplo("x".repeat(50)).icps.length, 2);
});
