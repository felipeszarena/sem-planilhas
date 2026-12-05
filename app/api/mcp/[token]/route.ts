import { NextResponse } from "next/server";
import { repo, isDemo } from "@/lib/data";
import { responder, tokenValido } from "@/lib/mcp";
import { rateLimited } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** POST /api/mcp/<token>: o MCP do Sem Planilhas para a IA da pessoa. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await tokenValido(token))) return NextResponse.json({ error: "Endereço inválido ou revogado. Gere um novo em Conexões." }, { status: 401 });
  if (rateLimited(`mcp:${token.slice(0, 12)}`, 120, 60_000)) return NextResponse.json({ error: "Muitas chamadas. Espere um minuto." }, { status: 429 });
  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } }, { status: 400 });
  }
  const lote = Array.isArray(corpo) ? corpo : [corpo];
  const respostas = (await Promise.all(lote.map((m) => responder(m ?? {})))).filter(Boolean);
  if (!isDemo()) {
    const r = repo();
    const s = await r.getSettings();
    if (s.prospeccao?.mcp) await r.updateSettings({ prospeccao: { ...s.prospeccao, mcp: { ...s.prospeccao.mcp, usado_em: new Date().toISOString() } } }).catch(() => {});
  }
  if (!respostas.length) return new NextResponse(null, { status: 202 });
  return NextResponse.json(Array.isArray(corpo) ? respostas : respostas[0]);
}

/** Sem stream do servidor: este MCP só responde a pedidos. */
export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
