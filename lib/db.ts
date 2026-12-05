import "server-only";

/**
 * Supabase no servidor via REST com a service key — mesmo mecanismo
 * do sistema de origem. A service key ignora RLS;
 * nunca sai do servidor.
 */

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export function dbConfigured(): boolean {
  return Boolean(URL && SERVICE_KEY);
}

function headers(extra?: Record<string, string>) {
  return {
    apikey: SERVICE_KEY as string,
    Authorization: `Bearer ${SERVICE_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

/** GET em /rest/v1/<table>?<query>. Retorna o array de linhas. */
export async function dbSelect<T>(table: string, query: string): Promise<T[]> {
  const res = await fetch(`${URL}/rest/v1/${table}?${query}`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`supabase select ${table} ${res.status}`);
  return res.json();
}

/** INSERT (return=representation). Retorna a linha criada. */
export async function dbInsert<T>(table: string, row: unknown): Promise<T> {
  const res = await fetch(`${URL}/rest/v1/${table}`, {
    method: "POST",
    headers: headers({ Prefer: "return=representation" }),
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(`supabase insert ${table} ${res.status}`);
  const data = await res.json();
  return Array.isArray(data) ? data[0] : data;
}

/** PATCH em linhas que casam com <match> (ex.: "id=eq.123"). */
export async function dbUpdate<T>(
  table: string,
  match: string,
  patch: unknown
): Promise<T[]> {
  const res = await fetch(`${URL}/rest/v1/${table}?${match}`, {
    method: "PATCH",
    headers: headers({ Prefer: "return=representation" }),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(`supabase update ${table} ${res.status}`);
  return res.json();
}

/** DELETE em linhas que casam com <match>. */
export async function dbDelete(table: string, match: string): Promise<void> {
  const res = await fetch(`${URL}/rest/v1/${table}?${match}`, {
    method: "DELETE",
    headers: headers(),
  });
  if (!res.ok) throw new Error(`supabase delete ${table} ${res.status}`);
}

/** POST em /rest/v1/rpc/<fn> — chama uma function do Postgres. */
export async function dbRpc<T>(fn: string, args: unknown): Promise<T> {
  const res = await fetch(`${URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`supabase rpc ${fn} ${res.status}`);
  return res.json();
}

/** UPSERT pela primary key (merge-duplicates). Retorna a linha final. */
export async function dbUpsert<T>(table: string, row: unknown): Promise<T> {
  const res = await fetch(`${URL}/rest/v1/${table}`, {
    method: "POST",
    headers: headers({
      Prefer: "return=representation,resolution=merge-duplicates",
    }),
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(`supabase upsert ${table} ${res.status}`);
  const data = await res.json();
  return Array.isArray(data) ? data[0] : data;
}
