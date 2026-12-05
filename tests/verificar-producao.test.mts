import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rodar, servidor, verificar, type Rota } from "./helpers.mts";

const VERSOES = fs.readdirSync("supabase/migrations").filter((n) => n.endsWith(".sql")).map((n) => n.replace(/\.sql$/, ""));
const SERVICE = "service-key";
const ANON = "anon-key";

/** Supabase falso que se comporta bem; `sobrescrever` troca respostas por rota. */
function supabase(sobrescrever: Record<string, ReturnType<Rota>> = {}): Rota {
  return (req) => {
    const u = new URL(req.url ?? "/", "http://x");
    const chave = `${u.pathname}`;
    if (chave in sobrescrever) return sobrescrever[chave];
    const key = req.headers.apikey;
    if (chave === "/rest/v1/schema_migrations") return key === SERVICE ? { body: VERSOES.map((version) => ({ version })) } : { status: 401 };
    if (chave === "/rest/v1/settings") return { body: [{ id: 1, studio_name: "Estúdio Teste" }] };
    if (chave === "/rest/v1/leads") return key === ANON ? { body: [] } : { body: [{ id: "1" }] };
    if (chave === "/auth/v1/admin/users") return key === SERVICE ? { body: { users: [] } } : { status: 401 };
    if (chave === "/auth/v1/settings") return { body: { external: { email: true } } };
    return undefined;
  };
}

const envOk = (url: string) => ({
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON,
  SUPABASE_SERVICE_ROLE_KEY: SERVICE,
  OWNER_EMAILS: "dono@exemplo.com",
});

async function comSupabase(sobrescrever: Parameters<typeof supabase>[0], fn: (url: string) => Promise<void>) {
  const s = await servidor(supabase(sobrescrever));
  try { await fn(s.url); } finally { await s.close(); }
}

test("sem envs: exit 1 e as 4 obrigatórias marcadas", async () => {
  const { code, out } = await verificar({});
  assert.equal(code, 1);
  for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "OWNER_EMAILS"]) {
    assert.match(out, new RegExp(`✗ env ${k}`));
  }
  assert.match(out, /4 item\(ns\) obrigatório/);
  assert.match(out, /modo demo/);
});

test("tudo certo: exit 0", async () => {
  await comSupabase({}, async (url) => {
    const { code, out } = await verificar(envOk(url));
    assert.equal(code, 0, out);
    assert.match(out, /✓ migrations aplicadas/);
    assert.match(out, /✓ RLS/);
    assert.match(out, /✓ login por e-mail habilitado/);
    assert.match(out, /Estúdio Teste/);
    assert.match(out, /Tudo certo para produção/);
  });
});

test("migration faltando: falha listando a versão", async () => {
  await comSupabase({ "/rest/v1/schema_migrations": { body: [] } }, async (url) => {
    const { code, out } = await verificar(envOk(url));
    assert.equal(code, 1);
    assert.match(out, new RegExp(`✗ migrations aplicadas\\s+faltam: ${VERSOES[0]}`));
  });
});

test("tabela schema_migrations inexistente (404): falha", async () => {
  await comSupabase({ "/rest/v1/schema_migrations": { status: 404, body: {} } }, async (url) => {
    const { code, out } = await verificar(envOk(url));
    assert.equal(code, 1);
    assert.match(out, /✗ migrations aplicadas.*HTTP 404/);
  });
});

test("anon key lendo leads (RLS desligado): falha", async () => {
  await comSupabase({ "/rest/v1/leads": { body: [{ id: "1" }] } }, async (url) => {
    const { code, out } = await verificar(envOk(url));
    assert.equal(code, 1);
    assert.match(out, /✗ RLS: chave pública não lê leads\s+a anon key leu dados/);
  });
});

test("RLS com leads vazio e 401 da anon key: ok", async () => {
  await comSupabase({ "/rest/v1/leads": { status: 401, body: {} } }, async (url) => {
    const { out } = await verificar(envOk(url));
    assert.match(out, /✓ RLS/);
  });
});

test("service key recusada (401): falha", async () => {
  await comSupabase({ "/rest/v1/schema_migrations": { status: 401, body: {} }, "/auth/v1/admin/users": { status: 401, body: {} } }, async (url) => {
    const { code, out } = await verificar(envOk(url));
    assert.equal(code, 1);
    assert.match(out, /✗ Supabase REST com a service key\s+HTTP 401/);
    assert.match(out, /✗ Supabase Auth \(admin\)/);
  });
});

test("provider de e-mail desligado: falha", async () => {
  await comSupabase({ "/auth/v1/settings": { body: { external: { email: false } } } }, async (url) => {
    const { code, out } = await verificar(envOk(url));
    assert.equal(code, 1);
    assert.match(out, /✗ login por e-mail habilitado\s+provider de e-mail desligado/);
  });
});

test("settings vazia: só aviso, exit 0", async () => {
  await comSupabase({ "/rest/v1/settings": { body: [] } }, async (url) => {
    const { code, out } = await verificar(envOk(url));
    assert.equal(code, 0, out);
    assert.match(out, /! dados do estúdio/);
  });
});

test("sem RESEND_API_KEY e sem POSTGRES_URL: avisos, não falhas", async () => {
  await comSupabase({}, async (url) => {
    const { code, out } = await verificar(envOk(url));
    assert.equal(code, 0);
    assert.match(out, /! Resend\s+sem RESEND_API_KEY/);
    assert.match(out, /! conexão direta ao Postgres/);
  });
});

// ---- --url ----
type Deploy = { login?: number; painel?: string; form?: string; token?: number };
async function comDeploy(d: Deploy, fn: (url: string) => Promise<void>) {
  const s = await servidor((req) => {
    const p = new URL(req.url ?? "/", "http://x").pathname;
    const csp = (v?: string): Record<string, string> => (v ? { "content-security-policy": v } : {});
    if (p === "/login") return { status: d.login ?? 200 };
    if (p === "/dashboard") return { status: 200, headers: csp(d.painel) };
    if (p === "/f") return { status: 200, headers: csp(d.form) };
    if (p === "/p/zzz") return { status: d.token ?? 404 };
    return undefined;
  });
  try { await fn(s.url); } finally { await s.close(); }
}
const bom: Deploy = { painel: "frame-ancestors 'none'", form: "frame-ancestors *" };

test("--url com cabeçalhos certos: exit 0", async () => {
  await comSupabase({}, (sb) => comDeploy(bom, async (url) => {
    const { code, out } = await verificar(envOk(sb), ["--url", url + "/"]);
    assert.equal(code, 0, out);
    assert.match(out, /✓ painel não abre em iframe/);
    assert.match(out, /✓ formulário \/f embutível/);
    assert.match(out, /✓ token malformado dá 404/);
  }));
});

test("--url: painel sem frame-ancestors 'none' falha", async () => {
  await comSupabase({}, (sb) => comDeploy({ ...bom, painel: undefined }, async (url) => {
    const { code, out } = await verificar(envOk(sb), ["--url", url]);
    assert.equal(code, 1);
    assert.match(out, /✗ painel não abre em iframe\s+sem Content-Security-Policy/);
  }));
});

test("--url: painel com frame-ancestors * falha", async () => {
  await comSupabase({}, (sb) => comDeploy({ ...bom, painel: "frame-ancestors *" }, async (url) => {
    const { code, out } = await verificar(envOk(sb), ["--url", url]);
    assert.equal(code, 1);
    assert.match(out, /✗ painel não abre em iframe/);
  }));
});

test("--url: /f sem frame-ancestors * falha", async () => {
  await comSupabase({}, (sb) => comDeploy({ ...bom, form: "frame-ancestors 'none'" }, async (url) => {
    const { code, out } = await verificar(envOk(sb), ["--url", url]);
    assert.equal(code, 1);
    assert.match(out, /✗ formulário \/f embutível/);
  }));
});

test("--url: /login 500 falha; /p/zzz 200 só avisa", async () => {
  await comSupabase({}, (sb) => comDeploy({ ...bom, login: 500, token: 200 }, async (url) => {
    const { code, out } = await verificar(envOk(sb), ["--url", url]);
    assert.equal(code, 1);
    assert.match(out, /✗ deploy responde\s+GET \/login → HTTP 500/);
    assert.match(out, /! token malformado/);
  }));
});

test("--url: /login 307 (redirect) conta como ok", async () => {
  await comSupabase({}, (sb) => comDeploy({ ...bom, login: 307 }, async (url) => {
    const { out } = await verificar(envOk(sb), ["--url", url]);
    assert.match(out, /✓ deploy responde/);
  }));
});

test("migrations esperadas incluem subpastas", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fa-mig-"));
  fs.cpSync("supabase/migrations", path.join(tmp, "supabase", "migrations"), { recursive: true });
  const sub = path.join(tmp, "supabase", "migrations", "modulo-x");
  fs.mkdirSync(sub);
  fs.writeFileSync(path.join(sub, "9999_tmp.sql"), "select 1;");
  try {
    await comSupabase({}, async (url) => {
      const { code, out } = await rodar("node", [path.resolve("scripts/verificar-producao.mts")], envOk(url), tmp);
      assert.equal(code, 1);
      assert.match(out, /faltam: 9999_tmp/);
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
