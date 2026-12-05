import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { decifrar } from "@/lib/cofre";
import type { Gerar } from "@/lib/pesquisa";
import type { ProvedorIA } from "@/lib/prospeccao";

/** A chave de API da pessoa, já decifrada, e uma função que gera texto com ela. */
export function gerador(api: { provedor: ProvedorIA; modelo: string; chave: string }): Gerar {
  const chave = decifrar(api.chave);
  const modelo = api.modelo;
  const pedir = async (url: string, headers: Record<string, string>, body: unknown) => {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(240_000) });
    if (!r.ok) throw new Error(`${api.provedor} respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return r.json() as Promise<{ choices?: { message?: { content?: string } }[]; candidates?: { content?: { parts?: { text?: string }[] } }[] }>;
  };

  if (api.provedor === "anthropic") {
    const client = new Anthropic({ apiKey: chave, timeout: 240_000 });
    // Opus, Sonnet e Fable aceitam a troca de modelo pelo servidor quando o pedido é recusado.
    const comFallback = /^claude-(opus|sonnet|fable)-5/.test(modelo);
    return async (prompt) => {
      const r = await client.beta.messages.create({
        model: modelo,
        max_tokens: 16000,
        messages: [{ role: "user", content: prompt }],
        ...(comFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      });
      if (r.stop_reason === "refusal") throw new Error("A IA recusou o pedido de pesquisa.");
      return r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    };
  }
  if (api.provedor === "openai" || api.provedor === "openrouter") {
    const base = api.provedor === "openrouter" ? "https://openrouter.ai/api/v1" : "https://api.openai.com/v1";
    return async (prompt) => {
      const j = await pedir(`${base}/chat/completions`, { Authorization: `Bearer ${chave}` }, { model: modelo, messages: [{ role: "user", content: prompt }], response_format: { type: "json_object" } });
      return j.choices?.[0]?.message?.content ?? "";
    };
  }
  return async (prompt) => {
    const j = await pedir(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, { "x-goog-api-key": chave }, { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } });
    return (j.candidates?.[0]?.content?.parts ?? []).map((x: { text?: string }) => x.text ?? "").join("");
  };
}

/** Lê uma página de notícias (RSS). */
export async function buscarFeed(url: string): Promise<string> {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (sem-planilhas)" }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  return r.text();
}
