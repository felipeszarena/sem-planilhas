/**
 * Um único "gerar texto" para os provedores mais comuns. Só fetch, sem SDK.
 * SEM_PLANILHAS_AI escolhe: anthropic · openai (ou qualquer API compatível) · gemini · ollama.
 */
export type Provedor = "anthropic" | "openai" | "gemini" | "ollama";

const PADRAO: Record<Provedor, string> = {
  anthropic: "claude-opus-5-5",
  openai: "gpt-5-mini",
  gemini: "gemini-2.5-flash",
  ollama: "llama3.1",
};

export function provedorAtual(): Provedor | null {
  const p = (process.env.SEM_PLANILHAS_AI ?? "").toLowerCase() as Provedor;
  return p in PADRAO ? p : null;
}

/** Credencial explícita (versão hospedada: uma por conta). Sem ela, vale o .env. */
export type Credencial = { provedor: Provedor; chave?: string; modelo?: string; baseUrl?: string };

export async function gerar(prompt: string, opts: { json?: boolean; cred?: Credencial } = {}): Promise<string> {
  const c = opts.cred;
  const p = c?.provedor ?? provedorAtual();
  if (!p) throw new Error("Defina SEM_PLANILHAS_AI (anthropic, openai, gemini ou ollama) no .env.");
  const modelo = c?.modelo || (c ? "" : process.env.SEM_PLANILHAS_MODEL) || PADRAO[p];
  const chave = (env: string) => (c ? c.chave ?? "" : process.env[env] ?? "");
  const pedir = async (url: string, headers: Record<string, string>, body: unknown) => {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(300_000) });
    if (!r.ok) throw new Error(`${p} ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return r.json() as Promise<any>;
  };

  if (p === "anthropic") {
    const j = await pedir("https://api.anthropic.com/v1/messages", { "x-api-key": chave("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01" }, {
      model: modelo,
      max_tokens: 16000,
      messages: [{ role: "user", content: prompt }],
    });
    if (j.stop_reason === "refusal") throw new Error("O modelo recusou o pedido.");
    return (j.content ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  }
  if (p === "openai" || p === "ollama") {
    const base = p === "ollama" ? `${process.env.OLLAMA_URL ?? "http://localhost:11434"}/v1` : c?.baseUrl ?? (c ? "https://api.openai.com/v1" : process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1");
    const j = await pedir(`${base}/chat/completions`, p === "openai" ? { Authorization: `Bearer ${chave("OPENAI_API_KEY")}` } : {}, {
      model: modelo,
      messages: [{ role: "user", content: prompt }],
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    });
    return j.choices?.[0]?.message?.content ?? "";
  }
  const j = await pedir(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${chave("GEMINI_API_KEY")}`, {}, {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    ...(opts.json ? { generationConfig: { responseMimeType: "application/json" } } : {}),
  });
  return (j.candidates?.[0]?.content?.parts ?? []).map((x: any) => x.text ?? "").join("");
}

/** Extrai o primeiro bloco JSON da resposta (modelos às vezes cercam com texto ou ```). */
export function extrairJson<T>(texto: string): T {
  const limpo = texto.replace(/```(?:json)?/g, "");
  const ini = limpo.search(/[[{]/);
  const fim = Math.max(limpo.lastIndexOf("]"), limpo.lastIndexOf("}"));
  if (ini < 0 || fim < ini) throw new Error("A resposta do modelo não trouxe JSON.");
  return JSON.parse(limpo.slice(ini, fim + 1)) as T;
}
