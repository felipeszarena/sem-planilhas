import { NextResponse } from "next/server";
import { tique } from "@/lib/rotinas-rodar";
import { siteUrl } from "@/lib/site-url";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Agendador das rotinas. Chame a cada 10 minutos com
 * `Authorization: Bearer <CRON_SECRET>` (Coolify, cron do servidor ou um
 * agendador externo). Na Vercel grátis, o vercel.json chama uma vez por dia:
 * as pesquisas rodam, mas o alerta de abordagem precisa do agendador frequente.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Defina CRON_SECRET" }, { status: 503 });
  const url = new URL(req.url);
  const enviado = req.headers.get("authorization") === `Bearer ${secret}` || url.searchParams.get("chave") === secret;
  if (!enviado) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  // Uma chamada por dia (Vercel grátis) precisa rodar todas as pesquisas do dia de uma vez.
  const diaria = url.searchParams.get("diaria") === "1";
  return NextResponse.json(await tique(await siteUrl(), Date.now(), { maxPesquisas: diaria ? 4 : 1 }));
}
