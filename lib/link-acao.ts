import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Acao } from "@/lib/prospeccao";

/**
 * Link assinado de uma ação do alerta (ex.: "Abordei" no Discord). Abre uma
 * página de confirmação; o link vale 3 dias e só para aquela empresa e ação.
 */
function segredo(): string {
  const base = process.env.APP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "demo";
  return `sem-planilhas:acao:${base}`;
}
const assinatura = (dados: string) => createHmac("sha256", segredo()).update(dados).digest("base64url").slice(0, 32);

export function assinarAcao(id: string, acao: Acao, agora = Date.now()): string {
  const dados = `${id}.${acao}.${Math.floor(agora / 1000) + 3 * 86400}`;
  return `${Buffer.from(dados).toString("base64url")}.${assinatura(dados)}`;
}

export function lerAcao(token: string, agora = Date.now()): { id: string; acao: Acao } | null {
  const [b64, sig] = token.split(".");
  if (!b64 || !sig) return null;
  const dados = Buffer.from(b64, "base64url").toString();
  const esperado = Buffer.from(assinatura(dados));
  const recebido = Buffer.from(sig);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  const [id, acao, exp] = dados.split(".");
  if (!id || !acao || Number(exp) * 1000 < agora) return null;
  return { id, acao: acao as Acao };
}
