/** Leitura de RSS/Atom sem dependência. Puro e testável. */
export type Materia = { titulo: string; link: string; data: string | null; resumo: string; fonte: string };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function limpar(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENT[e.toLowerCase()] ?? m)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const tag = (b: string, n: string) => b.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, "i"))?.[1] ?? "";

export function lerFeed(xml: string, fonte: string): Materia[] {
  const blocos = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  return blocos.flatMap((b) => {
    const titulo = limpar(tag(b, "title"));
    const link = limpar(tag(b, "link")) || (b.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "");
    if (!titulo || !/^https?:\/\//.test(link)) return [];
    return [{ titulo, link, data: limpar(tag(b, "pubDate") || tag(b, "published") || tag(b, "updated")) || null, resumo: limpar(tag(b, "description") || tag(b, "summary")).slice(0, 400), fonte: limpar(tag(b, "source")) || fonte }];
  });
}

/** Últimas `horas` horas, sem repetir link nem título. */
export function recentes(ms: Materia[], agora: number, horas = 30): Materia[] {
  const vistos = new Set<string>();
  return ms.filter((m) => {
    const t = m.data ? Date.parse(m.data) : NaN;
    if (Number.isFinite(t) && agora - t > horas * 36e5) return false;
    const k = m.titulo.toLowerCase().slice(0, 90);
    if (vistos.has(m.link) || vistos.has(k)) return false;
    vistos.add(m.link).add(k);
    return true;
  });
}

export async function coletar(feeds: { nome: string; url: string }[]): Promise<{ materias: Materia[]; falhas: string[] }> {
  const falhas: string[] = [];
  const lotes = await Promise.all(
    feeds.map(async (f, i) => {
      await new Promise((r) => setTimeout(r, i * 300));
      try {
        const r = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (sem-planilhas)" }, signal: AbortSignal.timeout(15_000) });
        if (!r.ok) throw new Error(String(r.status));
        return lerFeed(await r.text(), f.nome);
      } catch (e) {
        falhas.push(`${f.nome} (${(e as Error).message})`);
        return [];
      }
    }),
  );
  return { materias: lotes.flat(), falhas };
}
