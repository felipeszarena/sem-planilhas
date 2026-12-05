// Guarda do repositório público (Community): o CI falha se algo que é do
// um módulo pago chegar aqui. Ver AGENTS.md. Só roda em repositório público (ci.yml).
import fs from "node:fs";
import path from "node:path";

const raiz = process.argv[2] ?? process.cwd();
const erros = [];
const existe = (p) => fs.existsSync(path.join(raiz, p));

// modules/: só o index.ts, com a lista vazia.
if (existe("modules")) {
  for (const nome of fs.readdirSync(path.join(raiz, "modules"))) {
    if (nome !== "index.ts") erros.push(`modules/${nome} não pode estar no repositório público`);
  }
  if (existe("modules/index.ts")) {
    const src = fs.readFileSync(path.join(raiz, "modules/index.ts"), "utf8");
    if (!/export const MODULES:\s*ModuleManifest\[\]\s*=\s*\[\s*\];/.test(src)) {
      erros.push("modules/index.ts precisa exportar MODULES vazio no repositório público");
    }
  }
}

// Telas e migrations de módulos.
if (existe("app/dashboard/(pro)")) erros.push("app/dashboard/(pro) não pode estar no repositório público");
if (existe("supabase/migrations")) {
  for (const e of fs.readdirSync(path.join(raiz, "supabase/migrations"), { withFileTypes: true })) {
    if (e.isDirectory()) erros.push(`supabase/migrations/${e.name}/ é migration de módulo e não pode estar aqui`);
  }
}

if (erros.length) {
  console.error("Guarda do repositório público:\n" + erros.map((e) => `  ✗ ${e}`).join("\n"));
  process.exit(1);
}
console.log("✓ Guarda do repositório público: nada de módulo pago aqui.");
