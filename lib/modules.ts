import type { LucideIcon } from "lucide-react";

/**
 * Pontos de extensão do núcleo. Um módulo (do Pro, por exemplo) vive em
 * `modules/<chave>/` com telas em `app/dashboard/(pro)/…` e migrations em
 * `supabase/migrations/<chave>/`, e se registra em `modules/index.ts` —
 * o único arquivo do núcleo que ele substitui. Na edição Community a
 * lista é vazia.
 */

export interface ModuleNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Grupo do menu ("Comercial", "Relacionamento"…); grupo novo é criado antes de "Estúdio". */
  group: string;
}

export interface ModuleManifest {
  key: string;
  label: string;
  version: string;
  /** Versões do núcleo que o módulo aceita, ex.: ">=1.0.0 <2.0.0". */
  core: string;
  nav?: ModuleNavItem[];
}

const partes = (v: string) => v.split(".").map((n) => Number.parseInt(n, 10) || 0);

function compara(a: string, b: string): number {
  const [x, y] = [partes(a), partes(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

/** A versão do núcleo atende à faixa (operadores >=, >, <=, <, = separados por espaço)? */
export function versaoAtende(faixa: string, versao: string): boolean {
  return faixa
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .every((cond) => {
      const m = /^(>=|<=|>|<|=)?\s*v?(\d+(?:\.\d+){0,2})$/.exec(cond);
      if (!m) return false;
      const c = compara(versao, m[2]);
      switch (m[1] ?? "=") {
        case ">=": return c >= 0;
        case "<=": return c <= 0;
        case ">": return c > 0;
        case "<": return c < 0;
        default: return c === 0;
      }
    });
}
