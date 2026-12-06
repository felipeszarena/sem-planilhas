import { test } from "node:test";
import assert from "node:assert/strict";
import { assinarCorpo, contratoApi, empresaApi, hashToken, lerIntegracoes, numeros, paginar, propostaApi, tokenDaApi, urlWebhookValida, verificarAssinatura } from "../lib/integracoes.ts";
import type { Prospect } from "../lib/prospeccao.ts";
import type { Contract, Lead, Proposal, Receivable } from "../lib/types.ts";

const agora = Date.parse("2026-12-05T15:00:00Z");

test("tokenDaApi: acha pelo hash e recusa o resto", () => {
  const tokens = [{ id: "a", nome: "BI", hash: hashToken("sp_certo"), final: "erto", criado_em: "" }];
  assert.equal(tokenDaApi(tokens, "sp_certo")?.id, "a");
  assert.equal(tokenDaApi(tokens, "sp_errado"), null);
  assert.equal(tokenDaApi(tokens, ""), null);
});

test("assinatura do webhook: HMAC-SHA256 do corpo, conferida em tempo constante", () => {
  const corpo = JSON.stringify({ evento: "lead.novo", dados: { id: "1" } });
  const cab = assinarCorpo("whsec_x", corpo);
  assert.match(cab, /^sha256=[0-9a-f]{64}$/);
  assert.equal(verificarAssinatura("whsec_x", corpo, cab), true);
  assert.equal(verificarAssinatura("whsec_y", corpo, cab), false);
  assert.equal(verificarAssinatura("whsec_x", corpo + " ", cab), false);
  assert.equal(verificarAssinatura("whsec_x", corpo, null), false);
});

test("urlWebhookValida: só https público", () => {
  assert.equal(urlWebhookValida("https://n8n.exemplo.com/webhook/abc"), "https://n8n.exemplo.com/webhook/abc");
  for (const ruim of ["http://exemplo.com", "https://localhost/x", "https://127.0.0.1/x", "https://10.0.0.5/x", "https://192.168.1.2/x", "https://172.20.0.1/x", "https://user:senha@exemplo.com", "https://servico.internal/x", "nada"]) {
    assert.equal(urlWebhookValida(ruim), null, ruim);
  }
});

test("lerIntegracoes: descarta lixo e evento desconhecido", () => {
  const i = lerIntegracoes({ api: [{ id: "a", hash: "h" }, "x", { id: 1 }], webhooks: [{ id: "w", url: "https://a.com", segredo: "s", eventos: ["lead.novo", "inventado"] }, { url: "sem segredo" }] });
  assert.equal(i.api.length, 1);
  assert.deepEqual(i.webhooks.map((w) => w.eventos), [["lead.novo"]]);
  assert.equal(i.webhooks[0].ativo, true);
  assert.deepEqual(lerIntegracoes(null), { api: [], webhooks: [] });
});

test("a API não expõe link público, documento nem endereço de quem assinou", () => {
  const proposta = { id: "p", created_at: "", updated_at: "", token: "SEGREDO-P", lead_id: "l", title: "Site", status: "accepted", style: "formal", intro: null, results: [], scope: [{ name: "A", price: 1000, flex: "fixo" }, { name: "B", price: 500, flex: "removivel" }], valid_until: null, notes: "nota interna", removed: [1], sent_at: null, accepted_at: "2026-12-01", signer_name: "Ana", signer_email: "ana@x.com", view_count: 3, viewed_at: null } as unknown as Proposal;
  const p = propostaApi(proposta);
  assert.equal(p.total, 1000, "total aceito, sem o item removido");
  assert.ok(!JSON.stringify(p).includes("SEGREDO-P") && !("notes" in p) && !JSON.stringify(p).includes("ana@x.com"));
  const contrato = { id: "c", created_at: "", updated_at: "", token: "SEGREDO-C", lead_id: "l", proposal_id: "p", title: "C", template: null, clauses: [], value: 1000, status: "signed", sent_at: null, signed_at: "2026-12-02", signer_name: "Ana", signer_doc_type: "CPF", signer_doc: "123.456.789-00", signer_address: "Rua X", view_count: 1, content_hash: "abc" } as unknown as Contract;
  const c = JSON.stringify(contratoApi(contrato));
  for (const fora of ["SEGREDO-C", "123.456.789-00", "Rua X"]) assert.ok(!c.includes(fora), fora);
  const empresa = empresaApi({ id: "e", created_at: "2026-12-05T10:00:00Z", empresa: "Acme", notas: [{ em: "", texto: "interno", tipo: "nota" }], anterior: null } as unknown as Prospect);
  assert.ok(!("notas" in empresa) && !("anterior" in empresa));
});

test("numeros e paginar", () => {
  const prospects = [
    { status: "fila", created_at: "2026-12-05T09:00:00Z", ultimo_toque: null },
    { status: "abordada", created_at: "2026-12-01T09:00:00Z", ultimo_toque: "2026-12-05T11:00:00Z" },
    { status: "lead", created_at: "2026-11-20T09:00:00Z", ultimo_toque: "2026-11-25T11:00:00Z" },
  ] as unknown as Prospect[];
  const leads = [{ stage: "contato", value: 3000 }, { stage: "ganho", value: 5000 }] as unknown as Lead[];
  const receivables = [
    { status: "pendente", amount: 1000, due_date: "2026-12-01", paid_at: null },
    { status: "pendente", amount: 2000, due_date: "2026-12-20", paid_at: null },
    { status: "pago", amount: 700, due_date: "2026-12-02", paid_at: "2026-12-03T10:00:00Z" },
  ] as unknown as Receivable[];
  const n = numeros({ prospects, leads, proposals: [], contracts: [], receivables }, agora);
  assert.deepEqual(n.prospeccao, { na_fila: 1, abordadas: 1, responderam: 1, viraram_lead: 1, novas_hoje: 1, abordadas_hoje: 1 });
  assert.deepEqual(n.funil, { leads_abertos: 1, valor_aberto: 3000, ganhos: 1, perdidos: 0 });
  assert.deepEqual(n.recebimentos, { a_receber: 3000, vencido: 1000, recebido_no_mes: 700 });

  const xs = Array.from({ length: 5 }, (_, i) => ({ id: String(i), criada_em: `2026-12-0${i + 1}` }));
  const q = (s: string) => new URLSearchParams(s);
  assert.deepEqual(paginar(xs, q("limite=2"), "criada_em").proximo, 2);
  assert.deepEqual(paginar(xs, q("limite=2&de=4"), "criada_em"), { dados: [xs[4]], total: 5, proximo: null });
  assert.equal(paginar(xs, q("desde=2026-12-04"), "criada_em").total, 2);
});
