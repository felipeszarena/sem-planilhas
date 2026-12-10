/**
 * Identidade da pessoa (dez/2026): chaves que dizem "é a mesma pessoa/empresa"
 * mesmo quando o nome vem escrito diferente. Pura e testada; a mesma regra
 * vive na F&A Works (lib/identidade-pessoa.ts).
 *
 * Chaves: domínio, nome da empresa, perfil (LinkedIn /in/, Instagram, Behance,
 * Dribbble, X), e-mail e nome da pessoa + domínio. Basta uma em comum.
 */

export interface Identificavel {
  empresa?: string | null;
  dominio?: string | null;
  contato_nome?: string | null;
  contato_email?: string | null;
  contato_linkedin?: string | null;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
export const normNome = (s: string) => semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** example.com.br, sem protocolo, www, caminho ou porta. */
export function normDominio(s: string | null | undefined): string | null {
  if (!s) return null;
  const d = s.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[/?#:]/)[0];
  return d.includes(".") ? d : null;
}

const REDES: [RegExp, string][] = [
  [/linkedin\.com\/in\/([^/?#]+)/i, "li"],
  [/instagram\.com\/([^/?#]+)/i, "ig"],
  [/behance\.net\/([^/?#]+)/i, "be"],
  [/dribbble\.com\/([^/?#]+)/i, "dr"],
  [/(?:twitter|x)\.com\/([^/?#]+)/i, "x"],
];
const RESERVADOS = new Set(["p", "reel", "reels", "explore", "stories", "share", "intent", "home", "search"]);

/** "li:fulano-123" a partir de qualquer forma do link; null se não for perfil. */
export function normPerfil(url: string | null | undefined): string | null {
  if (!url) return null;
  for (const [re, rede] of REDES) {
    const m = url.match(re);
    if (!m) continue;
    const id = decodeURIComponent(m[1]).toLowerCase().replace(/^@/, "");
    if (!id || RESERVADOS.has(id)) return null;
    return `${rede}:${id}`;
  }
  const arroba = url.trim().match(/^@([a-z0-9._]{2,})$/i);
  return arroba ? `ig:${arroba[1].toLowerCase()}` : null;
}

const DOMINIOS_GENERICOS = new Set(["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "yahoo.com.br", "icloud.com", "live.com", "bol.com.br", "uol.com.br"]);

export function chavesDe(p: Identificavel): string[] {
  const k: string[] = [];
  const dom = normDominio(p.dominio);
  if (dom && !DOMINIOS_GENERICOS.has(dom)) k.push(`dom:${dom}`);
  const empresa = p.empresa ? normNome(p.empresa).replace(/ /g, "") : "";
  if (empresa.length >= 3) k.push(`nome:${empresa}`);
  const perfil = normPerfil(p.contato_linkedin);
  if (perfil) k.push(perfil);
  const email = p.contato_email?.trim().toLowerCase();
  if (email?.includes("@")) k.push(`email:${email}`);
  const pessoa = p.contato_nome ? normNome(p.contato_nome) : "";
  if (pessoa.includes(" ") && dom) k.push(`pessoa:${pessoa}@${dom}`);
  return k;
}

/** Separa os novos dos que já existem (na base ou repetidos na própria lista). */
export function separarPorIdentidade<T extends Identificavel>(novos: T[], existentes: Identificavel[]): { novos: T[]; repetidos: { item: T; chave: string }[] } {
  const vistas = new Set(existentes.flatMap(chavesDe));
  const ok: T[] = [];
  const repetidos: { item: T; chave: string }[] = [];
  for (const r of novos) {
    const ks = chavesDe(r);
    const bate = ks.find((k) => vistas.has(k));
    if (bate) repetidos.push({ item: r, chave: bate });
    else {
      ok.push(r);
      ks.forEach((k) => vistas.add(k));
    }
  }
  return { novos: ok, repetidos };
}

/** Empresa do Sem Planilhas → chaves (site, contato, e-mail, LinkedIn). */
export const chavesDoProspect = (p: { empresa: string; site?: string | null; contato?: string | null; email?: string | null; linkedin?: string | null }) =>
  chavesDe({ empresa: p.empresa, dominio: p.site, contato_nome: p.contato, contato_email: p.email, contato_linkedin: p.linkedin });

/** Todas as chaves de uma base, para checar quem já está. */
export const chavesDaBase = (ps: Parameters<typeof chavesDoProspect>[0][]) => new Set(ps.flatMap(chavesDoProspect));
