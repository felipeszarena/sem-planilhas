import "server-only";
import { headers } from "next/headers";

/**
 * URL pública do app: env explícita, senão deduzida do request (o proxy manda
 * x-forwarded-host). Lida em runtime (sem inlining do build), para valer ao
 * trocar a variável no servidor sem rebuild.
 */
export async function siteUrl(): Promise<string> {
  const vars = process.env;
  const env = vars.NEXT_PUBLIC_SITE_URL || vars.SITE_URL || vars.VERCEL_PROJECT_PRODUCTION_URL;
  if (env) return env.startsWith("http") ? env.replace(/\/$/, "") : `https://${env}`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
