import "server-only";
import fs from "fs/promises";
import path from "path";
import postgres from "postgres";

/**
 * Migrations sem SQL editor: o wizard /setup conecta direto no Postgres
 * do usuário (env injetada pela integração Supabase da Vercel) e roda os
 * arquivos de `supabase/migrations` em ordem. Cada arquivo é idempotente
 * e registra a própria versão em `schema_migrations`.
 */

const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");

export function databaseUrl(): string | null {
  return (
    process.env.POSTGRES_URL_NON_POOLING ??
    process.env.POSTGRES_URL ??
    process.env.DATABASE_URL ??
    null
  );
}

/**
 * Arquivos na ordem de aplicação: primeiro os do núcleo (raiz da pasta),
 * depois os de cada módulo (`supabase/migrations/<módulo>/`), em ordem
 * alfabética. A versão é o nome do arquivo sem `.sql` e precisa ser única.
 */
export async function migrationFiles(): Promise<{ version: string; sql: string }[]> {
  const entries = await fs.readdir(MIGRATIONS_DIR, { withFileTypes: true });
  const sqlIn = async (dir: string) =>
    (await fs.readdir(dir)).filter((n) => n.endsWith(".sql")).sort().map((n) => path.join(dir, n));
  const files = [
    ...(await sqlIn(MIGRATIONS_DIR)),
    ...(
      await Promise.all(
        entries
          .filter((e) => e.isDirectory())
          .map((e) => e.name)
          .sort()
          .map((d) => sqlIn(path.join(MIGRATIONS_DIR, d)))
      )
    ).flat(),
  ];
  return Promise.all(
    files.map(async (f) => ({
      version: path.basename(f).replace(/\.sql$/, ""),
      sql: await fs.readFile(f, "utf8"),
    }))
  );
}

/** Versões já aplicadas (lidas via REST — funciona mesmo sem POSTGRES_URL). */
export async function appliedVersions(): Promise<string[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/schema_migrations?select=version`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!res.ok) return []; // tabela ainda não existe
    const rows: { version: string }[] = await res.json();
    return rows.map((r) => r.version);
  } catch {
    return [];
  }
}

export async function runMigrations(): Promise<{ applied: string[] }> {
  const url = databaseUrl();
  if (!url) throw new Error("POSTGRES_URL não configurada");
  // SSL obrigatório no Supabase; Postgres local (dev) não tem.
  const local = /(@|\/\/)(localhost|127\.0\.0\.1)[:/]/.test(url);
  const sql = postgres(url, { ssl: local ? false : "require", max: 1, prepare: false });
  const applied: string[] = [];
  try {
    for (const m of await migrationFiles()) {
      await sql.unsafe(m.sql);
      applied.push(m.version);
    }
    // Recarrega o cache de schema do PostgREST (tabelas novas visíveis na hora).
    await sql.unsafe("notify pgrst, 'reload schema'");
  } finally {
    await sql.end({ timeout: 5 });
  }
  return { applied };
}
