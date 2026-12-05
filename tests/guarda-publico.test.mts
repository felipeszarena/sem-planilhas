import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rodar } from "./helpers.mts";

const raiz = process.cwd();
const tmps: string[] = [];
after(() => { for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); });

const guarda = (dir: string) => rodar("node", [path.join(raiz, "scripts/guarda-publico.mjs"), dir], {});

/** Raiz mínima válida: modules/index.ts vazio e migrations sem subpasta. */
function limpa() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "fa-cm-guarda-"));
  tmps.push(d);
  fs.mkdirSync(path.join(d, "modules"));
  fs.copyFileSync(path.join(raiz, "modules/index.ts"), path.join(d, "modules/index.ts"));
  fs.mkdirSync(path.join(d, "supabase/migrations"), { recursive: true });
  fs.writeFileSync(path.join(d, "supabase/migrations/0001_init.sql"), "select 1;");
  return d;
}

test("guarda passa no repositório atual", async () => {
  const r = await guarda(raiz);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /nada de módulo pago/);
});
test("guarda passa na raiz limpa", async () => {
  const r = await guarda(limpa());
  assert.equal(r.code, 0, r.out);
});
test("guarda falha com arquivo extra em modules/", async () => {
  const d = limpa();
  fs.mkdirSync(path.join(d, "modules/pro"));
  const r = await guarda(d);
  assert.equal(r.code, 1);
  assert.match(r.out, /modules\/pro/);
  const d2 = limpa();
  fs.writeFileSync(path.join(d2, "modules/extra.ts"), "export {};");
  assert.equal((await guarda(d2)).code, 1);
});
test("guarda falha com MODULES não vazio", async () => {
  const d = limpa();
  fs.writeFileSync(
    path.join(d, "modules/index.ts"),
    `import type { ModuleManifest } from "@/lib/modules";\nexport const MODULES: ModuleManifest[] = [{ key: "pro", label: "Pro", version: "1.0.0", core: ">=1.0.0" }];\n`
  );
  const r = await guarda(d);
  assert.equal(r.code, 1);
  assert.match(r.out, /MODULES vazio/);
});
test("guarda falha com app/dashboard/(pro)", async () => {
  const d = limpa();
  fs.mkdirSync(path.join(d, "app/dashboard/(pro)"), { recursive: true });
  const r = await guarda(d);
  assert.equal(r.code, 1);
  assert.match(r.out, /\(pro\)/);
});
test("guarda falha com subpasta em supabase/migrations/", async () => {
  const d = limpa();
  fs.mkdirSync(path.join(d, "supabase/migrations/pro"));
  const r = await guarda(d);
  assert.equal(r.code, 1);
  assert.match(r.out, /supabase\/migrations\/pro\//);
});
