import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as nodeModule from "node:module";
const { createRequire } = nodeModule;
const { stripTypeScriptTypes } = nodeModule as unknown as { stripTypeScriptTypes(codigo: string): string };
import vm from "node:vm";

// O next.config.ts usa __dirname (CJS), que o Node não oferece ao importá-lo
// direto: tira os tipos e avalia como CommonJS, como o Next faz.
const arquivo = new URL("../next.config.ts", import.meta.url);
const js = stripTypeScriptTypes(fs.readFileSync(arquivo, "utf8"))
  .replace(/^import (\w+) from "([^"]+)";$/gm, 'const $1 = require("$2");')
  .replace("export default", "module.exports =");
const mod = { exports: {} as { headers?: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]> } };
vm.runInNewContext(js, { module: mod, require: createRequire(arquivo), __dirname: new URL(".", arquivo).pathname });
const config = mod.exports;


test("headers(): CSP frame-ancestors 'none' em tudo e * em /f (última regra vence)", async () => {
  // JSON: os objetos vêm de outro contexto do vm
  const regras = JSON.parse(JSON.stringify(await config.headers!())) as Awaited<ReturnType<NonNullable<typeof config.headers>>>;
  assert.equal(regras.length, 2);
  assert.equal(regras[0].source, "/:path*");
  assert.deepEqual(regras[0].headers, [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }]);
  assert.equal(regras[1].source, "/f");
  assert.deepEqual(regras[1].headers, [{ key: "Content-Security-Policy", value: "frame-ancestors *" }]);
});
