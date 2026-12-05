import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import postgres from "postgres";
import { rodar, verificar } from "./helpers.mts";

// Precisa de um Postgres local em localhost:5432 (usuário = whoami, sem senha).
const usuario = os.userInfo().username;
const banco = `fa_cm_test_${process.pid}`;
const base = `postgres://${usuario}@localhost:5432`;
const admin = postgres(`${base}/postgres`, { max: 1 });
let disponivel = true;

before(async () => {
  try {
    await admin.unsafe(`create database ${banco}`);
  } catch {
    disponivel = false;
  }
});
after(async () => {
  if (disponivel) await admin.unsafe(`drop database if exists ${banco} with (force)`);
  await admin.end();
});

test("db:migrate + check:prod enxerga a conexão direta ao Postgres", async (t) => {
  if (!disponivel) return t.skip("Postgres local indisponível");
  const url = `${base}/${banco}`;
  // o schema usa o ambiente do Supabase; se faltar algo, o erro aparece aqui
  const mig = await rodar("npm", ["run", "db:migrate", "--silent"], { POSTGRES_URL: url });
  assert.equal(mig.code, 0, mig.out);
  assert.match(mig.out, /✓ 0001_init\.sql/);

  const v = await verificar({ POSTGRES_URL_NON_POOLING: url });
  assert.match(v.out, /✓ conexão direta ao Postgres/);
  assert.match(v.out, /✓ env POSTGRES_URL_NON_POOLING/);
});

test("Postgres inacessível: falha na conexão direta", async () => {
  const v = await verificar({ POSTGRES_URL: `postgres://nobody@localhost:1/x` });
  assert.equal(v.code, 1);
  assert.match(v.out, /✗ conexão direta ao Postgres/);
});
