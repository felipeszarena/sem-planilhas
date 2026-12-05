import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { dbConfigured } from "@/lib/db";

/**
 * Auth do dono do estúdio: Supabase Auth por magic link + allowlist
 * (OWNER_EMAILS). Sem banco configurado o app roda em modo demo, aberto.
 * Mesmo desenho do sistema de origem, sem cargos.
 */

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export function authConfigured(): boolean {
  return Boolean(URL && ANON_KEY);
}

export function ownerEmails(): string[] {
  return (process.env.OWNER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isOwner(email: string | null | undefined): boolean {
  return Boolean(email) && ownerEmails().includes(email!.toLowerCase());
}

export async function createAuthClient() {
  const store = await cookies();
  return createServerClient(URL as string, ANON_KEY as string, {
    cookies: {
      getAll() {
        return store.getAll();
      },
      setAll(toSet) {
        try {
          toSet.forEach(({ name, value, options }) =>
            store.set(name, value, options)
          );
        } catch {
          // Server Component: cookies só são gravados em actions/route handlers.
        }
      },
    },
  });
}

export async function sessionEmail(): Promise<string | null> {
  if (!authConfigured()) return null;
  try {
    const supabase = await createAuthClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.email ?? null;
  } catch {
    return null;
  }
}

export interface Session {
  email: string;
  demo: boolean;
}

/** Sessão válida ou null. Demo (sem banco) = sempre aberta. */
export async function getSession(): Promise<Session | null> {
  // Sessão e dados são sempre por request — nunca pré-renderizar no build
  // (no modo demo nada lê cookies, e o Next congelaria a página estática).
  await connection();
  if (!dbConfigured()) return { email: "demo", demo: true };
  const email = await sessionEmail();
  return email && isOwner(email) ? { email, demo: false } : null;
}

/** Para páginas: sem sessão → /login (ou /setup se o auth nem existe). */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (session) return session;
  redirect(authConfigured() ? "/login" : "/setup");
}

/** Para Server Actions: lança em vez de redirecionar. */
export async function assertSession(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new Error("Não autorizado");
  return session;
}

/**
 * Magic link gerado no servidor (admin API) para o e-mail sair pelo
 * Resend do estúdio, fora do SMTP/rate-limit padrão do Supabase.
 */
export async function generateMagicLinkToken(email: string): Promise<string | null> {
  if (!URL || !SERVICE_KEY) return null;
  const admin = createClient(URL, SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const generate = () => admin.auth.admin.generateLink({ type: "magiclink", email });
  let { data, error } = await generate();
  if (error) {
    const created = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (created.error) return null;
    ({ data, error } = await generate());
  }
  return error ? null : (data.properties?.hashed_token ?? null);
}
