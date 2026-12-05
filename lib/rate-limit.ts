import "server-only";

/** Rate limit em memória por chave (IP + rota). Suficiente para formulários
 *  públicos de um estúdio; não é defesa contra ataque distribuído. */
const hits = new Map<string, number[]>();

export function rateLimited(key: string, max = 8, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "local"
  );
}
