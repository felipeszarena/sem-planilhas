// Roda as migrations pelo terminal: `POSTGRES_URL=... npm run db:migrate`
import fs from "fs";
import path from "path";
import postgres from "postgres";

const url =
  process.env.POSTGRES_URL_NON_POOLING ??
  process.env.POSTGRES_URL ??
  process.env.DATABASE_URL;
if (!url) {
  console.error("Defina POSTGRES_URL (connection string do Supabase).");
  process.exit(1);
}
const dir = path.join(process.cwd(), "supabase", "migrations");
const local = /(@|\/\/)(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, { ssl: local ? false : "require", max: 1, prepare: false });
// Mesma ordem do /setup (lib/migrate.ts): núcleo, depois cada pasta de módulo.
const sqlIn = (d) => fs.readdirSync(d).filter((n) => n.endsWith(".sql")).sort().map((n) => path.join(d, n));
const files = [
  ...sqlIn(dir),
  ...fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
    .flatMap((d) => sqlIn(path.join(dir, d))),
];
for (const file of files) {
  await sql.unsafe(fs.readFileSync(file, "utf8"));
  console.log("✓", path.relative(dir, file));
}
await sql.unsafe("notify pgrst, 'reload schema'");
await sql.end();
