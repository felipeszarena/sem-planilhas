import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Cifra segredos guardados no banco (a chave de API da IA). AES-256-GCM com
 * chave derivada de APP_SECRET; sem ela, da service key do Supabase, que só
 * existe no servidor. O segredo nunca volta para o navegador.
 */
function chave(): Buffer {
  // Sem banco (modo demonstração) não há segredo de verdade guardado: chave fixa basta.
  const demo = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY;
  const base = process.env.APP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || (demo ? "sem-planilhas-demo" : "");
  if (!base) throw new Error("Defina APP_SECRET para guardar segredos (chave da IA, canais, webhooks).");
  return createHash("sha256").update(`sem-planilhas:${base}`).digest();
}

export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), dados.toString("base64")].join(".");
}

export function decifrar(guardado: string): string {
  const [v, iv, tagB64, dados] = guardado.split(".");
  if (v !== "v1" || !iv || !tagB64 || !dados) throw new Error("Chave guardada em formato desconhecido.");
  const d = createDecipheriv("aes-256-gcm", chave(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([d.update(Buffer.from(dados, "base64")), d.final()]).toString("utf8");
}

/** Hash do token do MCP: o token aparece uma vez para a pessoa e só o hash fica guardado. */
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const novoToken = () => randomBytes(24).toString("base64url");
