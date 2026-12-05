import { NextResponse } from "next/server";
import { repo } from "@/lib/data";
import { GERAL } from "@/lib/icp";
import { rodarPesquisa } from "@/lib/pesquisa-rodar";

export const maxDuration = 300;

/**
 * Pesquisa geral automática, uma vez por dia (Vercel Cron em `vercel.json`,
 * ou qualquer agendador chamando com `Authorization: Bearer <CRON_SECRET>`).
 * Só roda com a chave de API ligada e a pesquisa automática ativa.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Defina CRON_SECRET" }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const { prospeccao } = await repo().getSettings();
  if (!prospeccao?.api || !prospeccao.automatica) return NextResponse.json({ ok: true, motivo: "pesquisa automática desligada" });
  return NextResponse.json(await rodarPesquisa(GERAL, "agendada"));
}
