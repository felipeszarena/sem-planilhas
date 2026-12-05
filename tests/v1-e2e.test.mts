import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import { rodar } from "./helpers.mts";

// Lento (build + next start em modo demo). Rode com: npm run test:e2e
// O estado do demo vive na memória do processo: a ordem dos testes importa.
// Não rode junto de headers-e2e em paralelo (os dois fazem `next build`).
const ligado = process.env.E2E === "1";
const ENVIADO = "9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b";
const ASSINADO = "4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f";
const srvs: ChildProcess[] = [];
let sem = ""; // servidor sem CRON_SECRET
let com = ""; // servidor com CRON_SECRET=abc

const portaLivre = () =>
  new Promise<number>((ok) => {
    const s = net.createServer().listen(0, () => {
      const p = (s.address() as net.AddressInfo).port;
      s.close(() => ok(p));
    });
  });

async function subir(extra: Record<string, string>) {
  const porta = await portaLivre();
  const base = `http://127.0.0.1:${porta}`;
  srvs.push(
    spawn("npx", ["next", "start", "-p", String(porta)], {
      env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...extra } as unknown as NodeJS.ProcessEnv,
      stdio: "ignore",
      detached: true,
    })
  );
  for (let i = 0; i < 60; i++) {
    try { await fetch(base + "/login"); return base; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error("next start não subiu");
}

before(async () => {
  if (!ligado) return;
  const b = await rodar("npm", ["run", "build"], {}); // sem envs: modo demo
  assert.equal(b.code, 0, b.out);
  sem = await subir({});
  com = await subir({ CRON_SECRET: "abc" });
}, { timeout: 600_000 });

after(() => {
  for (const s of srvs) if (s.pid) try { process.kill(-s.pid); } catch { /* já caiu */ }
});

const post = (base: string, rota: string, corpo: unknown) =>
  fetch(base + rota, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) });
const revisao = (corpo: Record<string, unknown>) => post(sem, "/api/public/contract/revision", corpo);
const valida = { token: ENVIADO, clause_index: 0, request: "Marcador-e2e-revisao", requester: "Cliente E2E" };

test("e2e revisão: ok com o token do contrato enviado e aparece no painel", { skip: !ligado }, async () => {
  const r = await revisao(valida);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
  const painel = await fetch(sem + "/dashboard/contracts/c-03", { redirect: "manual" });
  assert.equal(painel.status, 200);
  assert.match(await painel.text(), /Marcador-e2e-revisao/);
});
test("e2e revisão: honeypot devolve ok sem gravar", { skip: !ligado }, async () => {
  const r = await revisao({ ...valida, request: "Marcador-honeypot", website: "http://spam" });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
  const painel = await fetch(sem + "/dashboard/contracts/c-03", { redirect: "manual" });
  assert.equal(painel.status, 200);
  assert.doesNotMatch(await painel.text(), /Marcador-honeypot/);
});
test("e2e revisão: 400 para cláusula inexistente e dados inválidos", { skip: !ligado }, async () => {
  assert.equal((await revisao({ ...valida, clause_index: 999 })).status, 400);
  assert.equal((await revisao({ ...valida, token: "xyz" })).status, 400);
});
test("e2e revisão: 409 no contrato assinado", { skip: !ligado }, async () => {
  assert.equal((await revisao({ ...valida, token: ASSINADO })).status, 409);
});

test("e2e assinatura: grava o código de verificação e a página o mostra", { skip: !ligado }, async () => {
  const antes = await (await fetch(`${sem}/c/${ENVIADO}`)).text();
  assert.doesNotMatch(antes, /Código de verificação/);
  const r = await post(sem, "/api/public/contract", {
    token: ENVIADO, name: "Luiza Andrade", doc_type: "CPF", doc: "123.456.789-09", address: "Rua A, 1 — São Paulo/SP", agreed: true,
  });
  assert.equal(r.status, 200);
  const depois = await (await fetch(`${sem}/c/${ENVIADO}`)).text();
  assert.match(depois, /Código de verificação:\s*(?:<!-- -->)?[0-9a-f]{8}…[0-9a-f]{8}/);
  // contrato já assinado: pedido de revisão passa a dar 409
  assert.equal((await revisao(valida)).status, 409);
});

test("e2e cron: 503 sem CRON_SECRET", { skip: !ligado }, async () => {
  assert.equal((await fetch(sem + "/api/cron/lembretes")).status, 503);
});
test("e2e cron: 401 sem header ou com segredo errado", { skip: !ligado }, async () => {
  assert.equal((await fetch(com + "/api/cron/lembretes")).status, 401);
  assert.equal((await fetch(com + "/api/cron/lembretes", { headers: { authorization: "Bearer errado" } })).status, 401);
  assert.equal((await fetch(com + "/api/cron/lembretes", { headers: { authorization: "abc" } })).status, 401);
});
test("e2e cron: 200 com 'Resend não configurado'", { skip: !ligado }, async () => {
  const r = await fetch(com + "/api/cron/lembretes", { headers: { authorization: "Bearer abc" } });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, enviados: 0, motivo: "Resend não configurado" });
});
