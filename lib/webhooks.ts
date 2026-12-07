import "server-only";
import { after } from "next/server";
import { decifrar } from "@/lib/cofre";
import { lookup } from "node:dns/promises";
import { isDemo, repo } from "@/lib/data";
import { assinarCorpo, lerIntegracoes, type Evento, type Webhook } from "@/lib/integracoes";
import { CONFIG_VAZIA } from "@/lib/prospeccao";

/**
 * Webhooks de saída. Cada evento vira um POST JSON para os endereços que
 * assinam aquele evento, assinado com HMAC-SHA256 (X-Sem-Planilhas-Assinatura).
 * Sem fila nem nova tentativa: o resultado do último envio fica em Conexões.
 */
export async function enviarWebhook(w: Webhook, evento: Evento | "teste", dados: unknown): Promise<{ status: number | null; erro: string | null }> {
  // No demo nada sai do servidor: o envio é simulado.
  if (isDemo()) return { status: 200, erro: null };
  const corpo = JSON.stringify({ evento, em: new Date().toISOString(), dados });
  try {
    if (!(await destinoPublico(w.url))) return { status: null, erro: "endereço aponta para rede interna" };
    const r = await fetch(w.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Sem-Planilhas-Webhook/1", "X-Sem-Planilhas-Evento": evento, "X-Sem-Planilhas-Assinatura": assinarCorpo(decifrar(w.segredo), corpo) },
      body: corpo,
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
    });
    return { status: r.status, erro: r.ok ? null : `respondeu ${r.status}` };
  } catch (e) {
    const m = (e as Error).message;
    const erro = /timeout|aborted/i.test(m) ? "não respondeu em 8 segundos" : /fetch failed|ENOTFOUND|ECONNREFUSED/i.test(m) ? "endereço inacessível" : m.slice(0, 160);
    return { status: null, erro };
  }
}

const IP_INTERNO = /^(127\.|10\.|192\.168\.|169\.254\.|0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|172\.(1[6-9]|2\d|3[01])\.|::1$|::$|f[cd]|fe[89ab]|::ffff:(127|10|192\.168|169\.254|0)\.)/i;
/** O nome resolve só para endereços públicos? Barra nomes que apontam para a rede interna. */
async function destinoPublico(url: string): Promise<boolean> {
  try {
    const ips = await lookup(new URL(url).hostname, { all: true });
    return ips.length > 0 && ips.every((x) => !IP_INTERNO.test(x.address));
  } catch {
    return false;
  }
}

async function disparar(evento: Evento, dados: unknown) {
  const r = repo();
  const s = await r.getSettings();
  const integ = lerIntegracoes(s.prospeccao?.integracoes);
  const alvos = integ.webhooks.filter((w) => w.ativo && w.eventos.includes(evento));
  if (!alvos.length) return;
  const resultados = await Promise.all(alvos.map(async (w) => ({ id: w.id, ...(await enviarWebhook(w, evento, dados)) })));
  // Guarda o último resultado de cada endereço (relê para não apagar mudanças feitas no meio).
  const atual = await r.getSettings();
  const i2 = lerIntegracoes(atual.prospeccao?.integracoes);
  const em = new Date().toISOString();
  i2.webhooks = i2.webhooks.map((w) => {
    const res = resultados.find((x) => x.id === w.id);
    return res ? { ...w, ultimo: { em, evento, status: res.status, erro: res.erro } } : w;
  });
  await r.updateSettings({ prospeccao: { ...CONFIG_VAZIA, ...atual.prospeccao, integracoes: i2 } });
}

/** Avisa os webhooks sem atrasar a resposta. Nunca lança erro para quem chamou. */
export function emitir(evento: Evento, dados: unknown): void {
  const rodar = () => disparar(evento, dados).catch((e) => console.error("[webhook]", evento, (e as Error).message));
  try {
    after(rodar);
  } catch {
    void rodar();
  }
}
