import { test } from "node:test";
import assert from "node:assert/strict";
import { lerResumo, numerosDoResumo, resumoDevido, textoDoResumo } from "../lib/resumo.ts";
import type { Prospect } from "../lib/prospeccao.ts";

const agora = Date.parse("2026-12-15T11:00:00Z"); // terça, 8h em Brasília; "ontem" = 14/12
const p = (o: Partial<Prospect>): Prospect => ({ id: Math.random().toString(36).slice(2), created_at: "2026-12-14T13:00:00Z", empresa: "Acme", contato: "Ana", cargo: "CEO", fato: "abriu filial", fato_em: null, fonte: "", fonte_url: "https://n.com/a", combina: "", nota: 80, status: "fila", qualificada: false, adiada_ate: null, ultimo_toque: null, retomadas: 0, motivo: null, lead_id: null, anterior: null, email: null, linkedin: null, site: null, notas: [], icp: null, ...o });
const nota = (texto: string, em: string) => ({ texto, em, tipo: "acao" as const });

test("lerResumo e resumoDevido", () => {
  assert.deepEqual(lerResumo(null), { ativo: false, hora: 7 });
  const cfg = { ativo: true, hora: 7 };
  assert.equal(resumoDevido(cfg, null, agora), true);
  assert.equal(resumoDevido(cfg, "2026-12-15", agora), false, "já foi hoje");
  assert.equal(resumoDevido({ ativo: true, hora: 9 }, null, agora), false, "antes da hora");
  assert.equal(resumoDevido({ ativo: false, hora: 7 }, null, agora), false);
});

test("numerosDoResumo conta o dia anterior no fuso da pessoa", () => {
  const prospects = [
    p({ status: "abordada", notas: [nota("Abordou", "2026-12-14T15:00:00Z")] }),
    p({ status: "respondeu", notas: [nota("Abordou", "2026-12-10T15:00:00Z"), nota("Recebeu resposta (Telegram)", "2026-12-14T20:00:00Z")] }),
    p({ created_at: "2026-12-15T10:00:00Z" }), // hoje: não conta em pesquisadas, mas está na fila
    p({ created_at: "2026-12-14T02:30:00Z" }), // 23h30 do dia 13 em Brasília
  ];
  const leads = [{ source: "prospeccao", created_at: "2026-12-14T21:00:00Z" }] as never;
  const proposals = [{ sent_at: "2026-12-14T12:00:00Z", accepted_at: null }, { sent_at: "2026-12-01T12:00:00Z", accepted_at: "2026-12-14T19:00:00Z" }] as never;
  const contracts = [{ signed_at: "2026-12-14T18:00:00Z" }] as never;
  const receivables = [{ status: "pago", paid_at: "2026-12-14T16:00:00Z", amount: 4800, due_date: "2026-12-14" }, { status: "pendente", paid_at: null, amount: 3600, due_date: "2026-12-10" }] as never;
  const n = numerosDoResumo({ prospects, leads, proposals, contracts, receivables }, agora);
  assert.equal(n.dia, "2026-12-14");
  assert.deepEqual([n.pesquisadas, n.abordadas, n.respostas, n.viraram_lead, n.propostas_enviadas, n.propostas_aceitas, n.contratos_assinados, n.recebido, n.fila_hoje, n.vencido], [2, 1, 1, 1, 1, 1, 1, 4800, 2, 3600]);
  const t = textoDoResumo(n, 40);
  assert.equal(t.assunto, "Resumo de 14/12: 1 resposta");
  assert.ok(t.linhas.some((l) => l.includes("Recebido: R$")));
  assert.ok(t.linhas.some((l) => l.startsWith("Hoje: 2 na fila")));
});
