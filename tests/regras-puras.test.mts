import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  probabilidadeDoLead, valorPonderado, sanitizarPipeline, proximoPassoDoLead,
  historicoDeEtapas, resumoPipeline, previsaoPorMes, PROBABILIDADE_PADRAO,
  type LeadPipeline, type AtividadeDeEtapa,
} from "../lib/pipeline.ts";
import { sugerirParcelas, valoresParcelas } from "../lib/parcelas.ts";
import { lembreteDevido, tituloLembrete } from "../lib/lembretes.ts";
import { contractContentHash, hashConfere, shortHash } from "../lib/contract-hash.ts";
import { versaoAtende } from "../lib/modules.ts";
import { CORE_VERSION } from "../lib/version.ts";

// 26/11/2026 ao meio-dia, fuso local
const NOW = new Date(2026, 10, 26, 12).getTime();
const DIA = 864e5;
const dia = (d: number) => {
  const x = new Date(NOW + d * DIA);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
const iso = (d: number) => new Date(NOW + d * DIA).toISOString();

/* ── pipeline: probabilidade e valor ── */

test("probabilidade padrão por etapa", () => {
  assert.deepEqual(
    (["novo", "contato", "proposta", "negociacao"] as const).map((stage) => probabilidadeDoLead({ stage })),
    [10, 20, 50, 70]
  );
  assert.equal(PROBABILIDADE_PADRAO.ganho, 100);
});
test("ganho é sempre 100 e perdido sempre 0, mesmo com ajuste", () => {
  assert.equal(probabilidadeDoLead({ stage: "ganho", probabilidade: 30 }), 100);
  assert.equal(probabilidadeDoLead({ stage: "perdido", probabilidade: 90 }), 0);
});
test("ajuste manual vence o padrão e é limitado a 0–100", () => {
  assert.equal(probabilidadeDoLead({ stage: "novo", probabilidade: 85 }), 85);
  assert.equal(probabilidadeDoLead({ stage: "novo", probabilidade: 0 }), 0);
  assert.equal(probabilidadeDoLead({ stage: "novo", probabilidade: 150 }), 100);
  assert.equal(probabilidadeDoLead({ stage: "novo", probabilidade: -5 }), 0);
  assert.equal(probabilidadeDoLead({ stage: "novo", probabilidade: null }), 10);
});
test("valor ponderado", () => {
  assert.equal(valorPonderado({ stage: "proposta", value: 1000 }), 500);
  assert.equal(valorPonderado({ stage: "proposta", value: 1000, probabilidade: 25 }), 250);
  assert.equal(valorPonderado({ stage: "proposta", value: null }), 0);
  assert.equal(valorPonderado({ stage: "ganho", value: 800 }), 800);
  assert.equal(valorPonderado({ stage: "perdido", value: 800 }), 0);
});

/* ── sanitizarPipeline ── */

test("sanitizarPipeline: válidos, vazios e ausentes", () => {
  assert.deepEqual(sanitizarPipeline({}), { patch: {} });
  assert.deepEqual(
    sanitizarPipeline({ probabilidade: 40.4, fechamento_previsto: "2026-12-15", proximo_passo: "  Ligar  ", proximo_passo_em: "2026-11-30" }),
    { patch: { probabilidade: 40, fechamento_previsto: "2026-12-15", proximo_passo: "Ligar", proximo_passo_em: "2026-11-30" } }
  );
  assert.deepEqual(
    sanitizarPipeline({ probabilidade: "", fechamento_previsto: null, proximo_passo: "", proximo_passo_em: "" }),
    { patch: { probabilidade: null, fechamento_previsto: null, proximo_passo: null, proximo_passo_em: null } }
  );
  assert.deepEqual(sanitizarPipeline({ proximo_passo: "   " }), { patch: { proximo_passo: null } });
  const longo = sanitizarPipeline({ proximo_passo: "x".repeat(900) }) as { patch: { proximo_passo: string } };
  assert.equal(longo.patch.proximo_passo.length, 500);
});
test("sanitizarPipeline: inválidos dão erro", () => {
  for (const body of [
    { probabilidade: 101 }, { probabilidade: -1 }, { probabilidade: "50" }, { probabilidade: NaN },
    { fechamento_previsto: "2026-02-30" }, { proximo_passo_em: "amanhã" }, { fechamento_previsto: 20261201 },
    { proximo_passo: 42 },
  ]) {
    assert.ok("error" in sanitizarPipeline(body), JSON.stringify(body));
  }
});

/* ── proximoPassoDoLead ── */

test("proximoPassoDoLead: estados", () => {
  const base = { stage: "contato" as const };
  const p = (proximo_passo_em: string | null) => proximoPassoDoLead({ ...base, proximo_passo: "Enviar proposta", proximo_passo_em }, NOW);
  assert.deepEqual(p(dia(-2)), { texto: "Enviar proposta", prazo: dia(-2), dias: -2, estado: "vencido" });
  assert.equal(p(dia(0))?.estado, "hoje");
  assert.equal(p(dia(4))?.estado, "em_dia");
  assert.equal(p(dia(4))?.dias, 4);
  assert.deepEqual(p(null), { texto: "Enviar proposta", prazo: null, dias: null, estado: "sem_prazo" });
});
test("proximoPassoDoLead: null sem texto e para ganho/perdido", () => {
  assert.equal(proximoPassoDoLead({ stage: "novo", proximo_passo: "  ", proximo_passo_em: dia(1) }, NOW), null);
  assert.equal(proximoPassoDoLead({ stage: "novo", proximo_passo: null }, NOW), null);
  assert.equal(proximoPassoDoLead({ stage: "ganho", proximo_passo: "x", proximo_passo_em: dia(1) }, NOW), null);
  assert.equal(proximoPassoDoLead({ stage: "perdido", proximo_passo: "x" }, NOW), null);
});

/* ── histórico e resumo ── */

const ev = (lead_id: string, d: number, to_stage: AtividadeDeEtapa["to_stage"], from_stage: AtividadeDeEtapa["from_stage"] = null, kind: AtividadeDeEtapa["kind"] = "stage"): AtividadeDeEtapa =>
  ({ lead_id, created_at: iso(d), kind, from_stage, to_stage });

test("historicoDeEtapas: só kind stage com to_stage, do lead, mais recente primeiro", () => {
  const ativ: AtividadeDeEtapa[] = [
    ev("a", -10, "contato", "novo"),
    ev("a", -3, "proposta", "contato"),
    ev("a", -5, null, null),              // sem to_stage (antes da v1.0)
    ev("a", -4, "ganho", "novo", "note"), // outro kind
    ev("b", -1, "ganho", "novo"),         // outro lead
  ];
  const h = historicoDeEtapas(ativ, "a");
  assert.deepEqual(h.map((x) => [x.de, x.para]), [["contato", "proposta"], ["novo", "contato"]]);
  assert.equal(h[0].quando, iso(-3));
});

test("resumoPipeline: taxa de ganho e dias para fechar na janela de 90 dias", () => {
  const lead = (id: string, stage: LeadPipeline["stage"], value: number | null, criado: number, extra: Partial<LeadPipeline> = {}): LeadPipeline =>
    ({ id, stage, value, created_at: iso(criado), ...extra });
  const leads = [
    lead("g1", "ganho", 1000, -30),   // fechou há 10 dias, ciclo 20
    lead("g2", "ganho", 2000, -50),   // fechou há 20 dias, ciclo 30
    lead("p1", "perdido", 500, -40),  // perdido há 5 dias
    lead("velho", "ganho", 900, -400),// ganho há 200 dias: fora da janela
    lead("semhist", "ganho", 100, -5),// sem atividade de etapa: não conta
    lead("a1", "proposta", 1000, -2), // aberto: 500 ponderado
    lead("a2", "novo", 200, -1, { probabilidade: 50 }), // 100
  ];
  const ativ = [
    ev("g1", -10, "ganho", "negociacao"), ev("g2", -20, "ganho", "proposta"),
    ev("p1", -5, "perdido", "contato"), ev("velho", -200, "ganho", "novo"),
  ];
  const r = resumoPipeline(leads, ativ, NOW);
  assert.equal(r.abertos, 2);
  assert.equal(r.pipelineAberto, 1200);
  assert.equal(r.ponderado, 600);
  assert.equal(r.ganhos, 2);
  assert.equal(r.perdidos, 1);
  assert.equal(r.taxaGanho, 67);
  assert.equal(r.diasParaFechar, 25);
  // janela menor deixa g2 e g1 de fora
  const curta = resumoPipeline(leads, ativ, NOW, 7);
  assert.equal(curta.ganhos, 0);
  assert.equal(curta.perdidos, 1);
  assert.equal(curta.taxaGanho, 0);
  assert.equal(curta.diasParaFechar, null);
});
test("resumoPipeline: sem desfecho → null", () => {
  const r = resumoPipeline([], [], NOW);
  assert.deepEqual(r, { abertos: 0, pipelineAberto: 0, ponderado: 0, ganhos: 0, perdidos: 0, taxaGanho: null, diasParaFechar: null });
});
test("resumoPipeline: usa a última passagem para a etapa atual (reabertura)", () => {
  const leads: LeadPipeline[] = [{ id: "x", stage: "ganho", value: 1, created_at: iso(-300) }];
  // ganhou há 200 dias, reabriu, e ganhou de novo há 5 dias → conta na janela
  const ativ = [ev("x", -200, "ganho"), ev("x", -100, "negociacao", "ganho"), ev("x", -5, "ganho", "negociacao")];
  assert.equal(resumoPipeline(leads, ativ, NOW).ganhos, 1);
});

/* ── previsaoPorMes ── */

test("previsaoPorMes: atrasados, meses, depois e sem data", () => {
  const l = (id: string, fechamento_previsto: string | null, stage: LeadPipeline["stage"] = "proposta", value = 100): LeadPipeline =>
    ({ id, stage, value, created_at: iso(-1), fechamento_previsto });
  const leads = [
    l("atras", "2026-11-25"),
    l("hoje", "2026-11-26"),
    l("nov", "2026-11-30"),
    l("dez", "2026-12-10", "negociacao"),
    l("abr", "2027-04-01"),      // 5º mês (nov..abr = 6 meses)
    l("longe", "2027-05-01"),    // depois
    l("sem", null),
    l("ganho", "2026-12-01", "ganho"), // fechado: ignorado
  ];
  const p = previsaoPorMes(leads, NOW);
  assert.deepEqual(p.atrasados.leads.map((x) => x.id), ["atras"]);
  assert.equal(p.meses.length, 6);
  assert.deepEqual(p.meses.map((m) => m.chave), ["2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04"]);
  assert.deepEqual(p.meses[0].leads.map((x) => x.id), ["hoje", "nov"]);
  assert.equal(p.meses[1].total, 100);
  assert.equal(p.meses[1].ponderado, 70);
  assert.deepEqual(p.meses[5].leads.map((x) => x.id), ["abr"]);
  assert.deepEqual(p.depois.leads.map((x) => x.id), ["longe"]);
  assert.deepEqual(p.semData.leads.map((x) => x.id), ["sem"]);
  assert.equal(p.atrasados.chave, "atrasados");
  assert.equal(p.semData.chave, "sem_data");
  assert.equal(p.meses[0].rotulo, "nov 2026");
});

/* ── parcelas ── */

const pag = (body: string) => [{ title: "Pagamento", body }];
const pcts = (s: ReturnType<typeof sugerirParcelas>) => s.parcelas.map((p) => p.percentual);

test("parcelas: percentuais da cláusula", () => {
  const s = sugerirParcelas(pag("O pagamento será de 50% na assinatura e 50% na entrega."));
  assert.equal(s.origem, "percentuais");
  assert.deepEqual(pcts(s), [50, 50]);
  assert.deepEqual(s.parcelas.map((p) => p.dias), [0, 30]);
});
test("parcelas: multa de 2% depois dos 100% fica de fora", () => {
  const s = sugerirParcelas(pag("Pagamento em 40%, 30% e 30%, com multa de 2% por atraso."));
  assert.equal(s.origem, "percentuais");
  assert.deepEqual(pcts(s), [40, 30, 30]);
});
test("parcelas: quantidade em número e por extenso", () => {
  const a = sugerirParcelas(pag("Pagamento em 4 parcelas mensais."));
  assert.equal(a.origem, "quantidade");
  assert.deepEqual(pcts(a), [25, 25, 25, 25]);
  const b = sugerirParcelas(pag("O valor será pago em três parcelas."));
  assert.equal(b.origem, "quantidade");
  assert.equal(b.parcelas.length, 3);
  assert.equal(Math.round(pcts(b).reduce((x, y) => x + y) * 100) / 100, 100);
});
test("parcelas: à vista e padrão", () => {
  assert.deepEqual(sugerirParcelas(pag("Pagamento à vista na assinatura.")), { origem: "a-vista", parcelas: [{ percentual: 100, dias: 0 }] });
  for (const c of [null, undefined, [], [{ title: "Objeto", body: "Criação de um site." }], pag("Será combinado depois.")]) {
    assert.deepEqual(sugerirParcelas(c), { origem: "padrao", parcelas: [{ percentual: 100, dias: 0 }] });
  }
});
test("valoresParcelas soma exato", () => {
  for (const total of [1000, 999.99, 0.1, 3333.33, 10]) {
    for (const ps of [[33.33, 33.33, 33.34], [40, 30, 30], [100], [50, 50]]) {
      const v = valoresParcelas(total, ps.map((percentual) => ({ percentual, dias: 0 })));
      assert.equal(Math.round(v.reduce((a, b) => a + b, 0) * 100), Math.round(total * 100), `${total} ${ps}`);
    }
  }
  assert.deepEqual(valoresParcelas(100, [{ percentual: 50, dias: 0 }, { percentual: 50, dias: 30 }]), [50, 50]);
});

/* ── lembretes ── */

const rec = (due: number | null, extra: Record<string, unknown> = {}) =>
  ({ status: "pendente" as const, due_date: due === null ? null : dia(due), reminded_at: null, ...extra }) as Parameters<typeof lembreteDevido>[0];

test("lembreteDevido só nos marcos 3, 0, -3 e -7", () => {
  const por = (d: number) => lembreteDevido(rec(d), NOW);
  assert.deepEqual(por(3), { momento: "antes", dias: 3 });
  assert.deepEqual(por(0), { momento: "hoje", dias: 0 });
  assert.deepEqual(por(-3), { momento: "atrasado", dias: -3 });
  assert.deepEqual(por(-7), { momento: "atrasado", dias: -7 });
  for (const d of [10, 4, 2, 1, -1, -2, -4, -6, -8, -30]) assert.equal(por(d), null, String(d));
  assert.equal(lembreteDevido(rec(null), NOW), null);
});
test("lembreteDevido: nada para pago/cancelado e nada se já lembrado hoje", () => {
  assert.equal(lembreteDevido(rec(0, { status: "pago" }), NOW), null);
  assert.equal(lembreteDevido(rec(0, { status: "cancelado" }), NOW), null);
  assert.equal(lembreteDevido(rec(0, { reminded_at: new Date(NOW - 3600e3).toISOString() }), NOW), null);
  // lembrado ontem → pode de novo
  assert.deepEqual(lembreteDevido(rec(-3, { reminded_at: iso(-1) }), NOW), { momento: "atrasado", dias: -3 });
});
test("tituloLembrete: singular e plural", () => {
  assert.equal(tituloLembrete({ momento: "hoje", dias: 0 }), "Sua parcela vence hoje");
  assert.equal(tituloLembrete({ momento: "antes", dias: 3 }), "Sua parcela vence em 3 dias");
  assert.equal(tituloLembrete({ momento: "antes", dias: 1 }), "Sua parcela vence em 1 dia");
  assert.equal(tituloLembrete({ momento: "atrasado", dias: -3 }), "Sua parcela venceu há 3 dias");
  assert.equal(tituloLembrete({ momento: "atrasado", dias: -1 }), "Sua parcela venceu há 1 dia");
});

/* ── hash do contrato ── */

const studio = { legal_name: "Estúdio LTDA", studio_name: "Estúdio", tax_id: "11.222.333/0001-44" };
const contrato = { title: "Contrato de site", value: 5000, clauses: [{ title: "Objeto", body: "Criar site." }, { title: "Pagamento", body: "50/50." }] };

test("hash: estável e sensível ao que as partes acordam", () => {
  const h = contractContentHash(contrato, studio);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(contractContentHash(structuredClone(contrato), { ...studio }), h);
  assert.notEqual(contractContentHash({ ...contrato, title: "Outro" }, studio), h);
  assert.notEqual(contractContentHash({ ...contrato, value: 5001 }, studio), h);
  assert.notEqual(contractContentHash({ ...contrato, clauses: [contrato.clauses[0], { title: "Pagamento", body: "100% à vista." }] }, studio), h);
  assert.notEqual(contractContentHash(contrato, { ...studio, tax_id: "99" }), h);
  assert.notEqual(contractContentHash(contrato, { ...studio, legal_name: "Outra LTDA" }), h);
});
test("hash: dados do assinante não entram", () => {
  const h = contractContentHash(contrato, studio);
  const comAssinante = { ...contrato, signer_name: "Maria", signer_doc: "123", signer_address: "Rua X" };
  assert.equal(contractContentHash(comAssinante, studio), h);
});
test("hashConfere: null, true, false; shortHash", () => {
  const h = contractContentHash(contrato, studio);
  assert.equal(hashConfere({ ...contrato, content_hash: null }, studio), null);
  assert.equal(hashConfere({ ...contrato, content_hash: h }, studio), true);
  assert.equal(hashConfere({ ...contrato, title: "Alterado", content_hash: h }, studio), false);
  assert.equal(shortHash(h), `${h.slice(0, 8)}…${h.slice(-8)}`);
});

/* ── módulos e versão ── */

test("versaoAtende", () => {
  const f = ">=1.0.0 <2.0.0";
  assert.equal(versaoAtende(f, "1.0.0"), true);
  assert.equal(versaoAtende(f, "1.9.9"), true);
  assert.equal(versaoAtende(f, "2.0.0"), false);
  assert.equal(versaoAtende(f, "0.9.0"), false);
  assert.equal(versaoAtende("=1.0.0", "1.0.0"), true);
  assert.equal(versaoAtende("=1.0.0", "1.0.1"), false);
  assert.equal(versaoAtende("1.0.0", "1.0.0"), true);
  assert.equal(versaoAtende(">1.0", "1.0.1"), true);
});
test("versaoAtende: faixa malformada → false", () => {
  for (const f of ["abc", ">=x.y", ">>1.0.0", "~1.0.0", ">=1.0.0 lixo"]) assert.equal(versaoAtende(f, "1.0.0"), false, f);
});
test("CORE_VERSION = version do package.json", () => {
  const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(CORE_VERSION, pkg.version);
});
