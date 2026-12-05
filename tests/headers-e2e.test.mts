import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import { rodar } from "./helpers.mts";

// Lento (build + next start). Rode com: npm run test:e2e
const ligado = process.env.E2E === "1";
let srv: ChildProcess | undefined;
let base = "";

async function portaLivre() {
  return new Promise<number>((ok) => {
    const s = net.createServer().listen(0, () => {
      const p = (s.address() as net.AddressInfo).port;
      s.close(() => ok(p));
    });
  });
}

before(async () => {
  if (!ligado) return;
  // sem envs do Supabase: o app sobe em modo demo
  const b = await rodar("npm", ["run", "build"], {});
  assert.equal(b.code, 0, b.out);
  const porta = await portaLivre();
  base = `http://127.0.0.1:${porta}`;
  srv = spawn("npx", ["next", "start", "-p", String(porta)], {
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" } as unknown as NodeJS.ProcessEnv,
    stdio: "ignore",
    detached: true,
  });
  for (let i = 0; i < 60; i++) {
    try { await fetch(base + "/login"); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error("next start não subiu");
}, { timeout: 600_000 });

after(() => {
  if (srv?.pid) try { process.kill(-srv.pid); } catch { /* já caiu */ }
});

const csp = async (p: string) => (await fetch(base + p, { redirect: "manual" })).headers.get("content-security-policy");

test("e2e: /dashboard, / e /login proíbem iframe", { skip: !ligado }, async () => {
  for (const p of ["/dashboard", "/", "/login"]) assert.equal(await csp(p), "frame-ancestors 'none'", p);
});
test("e2e: /f é embutível", { skip: !ligado }, async () => {
  assert.equal(await csp("/f"), "frame-ancestors *");
});
