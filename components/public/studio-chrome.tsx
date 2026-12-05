import type { StudioSettings } from "@/lib/types";

/**
 * Chrome das páginas públicas: a marca é do ESTÚDIO do usuário (logo/nome),
 * com a assinatura discreta do produto no rodapé — o loop de indicação.
 */
export function StudioMark({ studio, label }: { studio: StudioSettings; label: string }) {
  const initial = studio.studio_name.trim().charAt(0).toUpperCase() || "E";
  return (
    <div className="flex items-center gap-3">
      {studio.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo externo do estúdio
        <img src={studio.logo_url} alt={studio.studio_name} className="h-7 w-7 rounded-md object-cover" />
      ) : (
        <span
          className="flex h-7 w-7 items-center justify-center rounded-md font-display text-sm text-white"
          style={{ background: "var(--studio)" }}
        >
          {initial}
        </span>
      )}
      <p className="label-micro">
        {label} · {studio.studio_name}
      </p>
    </div>
  );
}

export function PoweredBy() {
  return (
    <p className="mt-14 text-center label-micro">
      <a
        href="https://github.com/felipeszarena/sem-planilhas"
        target="_blank"
        rel="noreferrer"
        className="transition-colors hover:text-foreground"
      >
        Feito com Sem Planilhas
      </a>
    </p>
  );
}

/** Estilo inline que injeta a cor do estúdio como token (--studio). */
export function studioStyle(studio: StudioSettings): React.CSSProperties {
  return { "--studio": studio.accent } as React.CSSProperties;
}
