import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import postgres from "postgres";
import { rodar } from "./helpers.mts";

// Precisa de um Postgres local em localhost:5432 (usuário = whoami, sem senha).
const usuario = os.userInfo().username;
const banco = `fa_cm_v1_${process.pid}`;
const base = `postgres://${usuario}@localhost:5432`;
const url = `${base}/${banco}`;
const raiz = process.cwd();
const admin = postgres(`${base}/postgres`, { max: 1 });
let disponivel = true;
let sql: ReturnType<typeof postgres>;
const tmps: string[] = [];

before(async () => {
  try {
    await admin.unsafe(`create database ${banco}`);
    sql = postgres(url, { max: 1 });
  } catch {
    disponivel = false;
  }
});
after(async () => {
  if (disponivel) {
    await sql?.end();
    await admin.unsafe(`drop database if exists ${banco} with (force)`);
  }
  await admin.end();
  for (const d of tmps) fs.rmSync(d, { recursive: true, force: true });
});

const migrar = (cwd = raiz, u = url) =>
  rodar("node", [path.join(raiz, "scripts/migrate.mjs")], { POSTGRES_URL: u }, cwd);

test("0002/0003/0004 rodam duas vezes (idempotentes) e criam o schema", async (t) => {
  if (!disponivel) return t.skip("Postgres local indisponível");
  const a = await migrar();
  assert.equal(a.code, 0, a.out);
  assert.ok(a.out.indexOf("0001_init.sql") < a.out.indexOf("0002_comercial.sql"), a.out);
  assert.ok(a.out.indexOf("0002_comercial.sql") < a.out.indexOf("0003_prospeccao.sql"), a.out);
  assert.ok(a.out.indexOf("0003_prospeccao.sql") < a.out.indexOf("0004_funil.sql"), a.out);
  const b = await migrar();
  assert.equal(b.code, 0, b.out);

  const cols = async (tabela: string) =>
    (await sql`select column_name from information_schema.columns where table_schema='public' and table_name=${tabela}`).map((r) => r.column_name as string);
  const leads = await cols("leads");
  for (const c of ["probabilidade", "fechamento_previsto", "proximo_passo", "proximo_passo_em"]) assert.ok(leads.includes(c), `leads.${c}`);
  const act = await cols("activities");
  assert.ok(act.includes("from_stage") && act.includes("to_stage"));
  assert.ok((await cols("contracts")).includes("content_hash"));
  assert.ok((await cols("receivables")).includes("reminded_at"));
  const [rem] = await sql`select data_type, is_nullable, column_default from information_schema.columns where table_name='settings' and column_name='reminders'`;
  assert.equal(rem.data_type, "boolean");
  assert.equal(rem.is_nullable, "NO");
  assert.match(rem.column_default, /true/);
  assert.deepEqual(
    (await cols("contract_revisions")).sort(),
    ["clause_index", "clause_title", "contract_id", "created_at", "id", "request", "requester", "resolved_at", "status"]
  );

  const [rls] = await sql`select relrowsecurity from pg_class where relname='contract_revisions'`;
  assert.equal(rls.relrowsecurity, true);

  const versoes = (await sql`select version from schema_migrations order by version`).map((r) => r.version);
  assert.deepEqual(versoes, ["0001_init", "0002_comercial", "0003_prospeccao", "0004_funil", "0005_icps", "0006_conversa"]);

  // 0004: fases livres, pós-venda, funil e notas
  await sql`insert into leads (name, stage) values ('fase livre', 'consultiva-3')`;
  const [{ n: travas }] = await sql`select count(*)::int n from pg_constraint where conname='leads_stage_check'`;
  assert.equal(travas, 0);
  assert.ok((await cols("leads")).includes("pos_venda"));
  const [fu] = await sql`select data_type from information_schema.columns where table_name='settings' and column_name='funil'`;
  assert.equal(fu.data_type, "jsonb");
  for (const c of ["email", "linkedin", "site", "notas"]) assert.ok((await cols("prospects")).includes(c), `prospects.${c}`);

  // 0003: prospects com RLS e settings.prospeccao
  const [rlsP] = await sql`select relrowsecurity from pg_class where relname='prospects'`;
  assert.equal(rlsP.relrowsecurity, true);
  for (const c of ["empresa", "fato", "nota", "status", "qualificada", "adiada_ate", "retomadas", "anterior", "lead_id"])
    assert.ok((await cols("prospects")).includes(c), `prospects.${c}`);
  const [pc] = await sql`select data_type from information_schema.columns where table_name='settings' and column_name='prospeccao'`;
  assert.equal(pc.data_type, "jsonb");
});

test("constraints: probabilidade 0–100 e status da revisão", async (t) => {
  if (!disponivel) return t.skip("Postgres local indisponível");
  const ins = (p: number | null) => sql`insert into leads (name, probabilidade) values ('x', ${p}) returning id`;
  await ins(0); await ins(100); await ins(null);
  await assert.rejects(ins(101), /leads_probabilidade_check/);
  await assert.rejects(ins(-1), /leads_probabilidade_check/);

  const [c] = await sql`insert into contracts (title) values ('t') returning id`;
  await sql`insert into contract_revisions (contract_id, clause_index, request, requester) values (${c.id}, 0, 'r', 'q')`;
  await assert.rejects(
    sql`insert into contract_revisions (contract_id, clause_index, request, requester, status) values (${c.id}, 0, 'r', 'q', 'xis')`,
    /check/
  );
  // on delete cascade
  await sql`delete from contracts where id=${c.id}`;
  const [{ n }] = await sql`select count(*)::int n from contract_revisions`;
  assert.equal(n, 0);
});

test("migrate: subpasta de módulo roda depois dos arquivos da raiz", async (t) => {
  if (!disponivel) return t.skip("Postgres local indisponível");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fa-cm-mig-"));
  tmps.push(tmp);
  const dir = path.join(tmp, "supabase", "migrations");
  fs.cpSync(path.join(raiz, "supabase", "migrations"), dir, { recursive: true });
  // nomes escolhidos para que a ordem alfabética global contradiga a esperada
  fs.mkdirSync(path.join(dir, "aaa-modulo"));
  fs.writeFileSync(path.join(dir, "aaa-modulo", "0001_modulo.sql"), "create table if not exists modulo_a (id int);\n");
  fs.writeFileSync(path.join(dir, "aaa-modulo", "0002_modulo.sql"), "create table if not exists modulo_b (id int);\n");
  fs.mkdirSync(path.join(dir, "zzz-outro"));
  fs.writeFileSync(path.join(dir, "zzz-outro", "0001_outro.sql"), "create table if not exists modulo_c (id int);\n");
  fs.writeFileSync(path.join(dir, "leia-me.txt"), "ignorado");

  const db = `${banco}_mod`;
  await admin.unsafe(`create database ${db}`);
  try {
    const r = await migrar(tmp, `${base}/${db}`);
    assert.equal(r.code, 0, r.out);
    const ordem = [...r.out.matchAll(/✓ (\S+)/g)].map((m) => m[1]);
    assert.deepEqual(ordem, [
      "0001_init.sql", "0002_comercial.sql", "0003_prospeccao.sql", "0004_funil.sql", "0005_icps.sql", "0006_conversa.sql",
      path.join("aaa-modulo", "0001_modulo.sql"), path.join("aaa-modulo", "0002_modulo.sql"),
      path.join("zzz-outro", "0001_outro.sql"),
    ]);
    const mod = postgres(`${base}/${db}`, { max: 1 });
    const tabelas = (await mod`select table_name from information_schema.tables where table_name like 'modulo_%' order by 1`).map((x) => x.table_name);
    await mod.end();
    assert.deepEqual(tabelas, ["modulo_a", "modulo_b", "modulo_c"]);
  } finally {
    await admin.unsafe(`drop database if exists ${db} with (force)`);
  }
});

test("lib/migrate.ts (/setup) lê a mesma ordem das subpastas", () => {
  const src = fs.readFileSync(path.join(raiz, "lib/migrate.ts"), "utf8");
  assert.match(src, /isDirectory\(\)/);
  assert.match(src, /withFileTypes: true/);
});
