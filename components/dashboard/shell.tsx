"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, LogOut } from "lucide-react";
import { Guia } from "@/components/os/guia";
import { Tour } from "@/components/os/tour";
import { MenuContextoProvider } from "@/components/os/menu-contexto";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { breadcrumb, isActive, NAV_GROUPS } from "@/lib/nav";
import { useTheme } from "@/lib/theme-context";
import { cn } from "@/lib/utils";

/**
 * Anatomia do painel: pane de navegação fixa +
 * pane de conteúdo com topbar de breadcrumb. Um breakpoint só (md):
 * no mobile a sidebar vira header + pílulas horizontais.
 */
export function DashboardShell({
  studioName,
  logoUrl,
  identity,
  demo,
  counts,
  children,
}: {
  studioName: string;
  logoUrl: string | null;
  identity: string;
  demo: boolean;
  /** Pendências por rota (ex.: leads parados) — badge na nav. */
  counts: Record<string, number>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const crumb = breadcrumb(pathname);
  const { resolvedTheme } = useTheme();
  const initial = studioName.trim().charAt(0).toUpperCase() || "E";

  const workspace = (
    <div className="flex items-center gap-3">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo externo do estúdio, domínio desconhecido
        <img src={logoUrl} alt="" className="h-8 w-8 rounded-lg border border-border/60 object-cover" />
      ) : (
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border/60 bg-card font-display text-sm">
          {initial}
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{studioName}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG local pequeno */}
          <img src="/simbolo.svg" alt="" className="h-3 w-auto" />
          Sem Planilhas
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh w-full">
      {/* Pane de navegação — desktop */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border/60 bg-card/40 md:flex">
        <div className="px-4 py-4">{workspace}</div>
        <Separator />
        <nav aria-label="Principal" className="flex-1 space-y-6 overflow-y-auto px-2 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="label-micro mb-2 px-2">{group.label}</p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(pathname, item.href);
                  const count = counts[item.href] ?? 0;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex h-8 items-center gap-2.5 rounded-lg px-2 text-sm transition-colors",
                          active
                            ? "bg-secondary text-foreground"
                            : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                        )}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span className="flex-1 truncate">{item.label}</span>
                        {count > 0 && (
                          <span
                            title={`${count} pendente${count > 1 ? "s" : ""}`}
                            className="rounded-full border border-warning/40 bg-warning/10 px-1.5 font-mono text-[10px] text-warning-text"
                          >
                            {count}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <Separator />
        <div className="space-y-3 px-4 py-4">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs text-muted-foreground" title={identity}>
              {demo ? "Modo demo" : identity}
            </p>
            {!demo && (
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  aria-label="Sair"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </form>
            )}
          </div>
          <a
            href="https://github.com/felipeszarena/sem-planilhas"
            target="_blank"
            rel="noreferrer"
            className="label-micro text-muted-foreground transition-colors hover:text-foreground"
          >
            Sem Planilhas · código aberto
          </a>
        </div>
      </aside>

      {/* Pane de conteúdo */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-xl">
          <div className="flex items-center gap-3 px-4 py-3 md:px-6">
            <div className="md:hidden">{workspace}</div>
            <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-sm md:flex">
              <span className="text-muted-foreground">{crumb.group}</span>
              <span className="text-muted-foreground/50">›</span>
              <h1 className="font-medium">{crumb.page}</h1>
            </nav>
            <div className="ml-auto flex items-center gap-2">
              {demo && (
                <Badge
                  variant="outline"
                  title="Sem banco configurado: dados fictícios em memória, reiniciam a cada deploy."
                  className="border-info/40 bg-info/10 font-mono text-[9px] text-info-text"
                >
                  DEMO
                </Badge>
              )}
              <a
                href="/f"
                target="_blank"
                rel="noreferrer"
                className="hidden h-8 items-center gap-1.5 rounded-lg border border-border/60 px-3 text-xs text-muted-foreground transition-colors hover:border-border hover:text-foreground sm:flex"
              >
                Formulário público
                <ExternalLink className="h-3 w-3" />
              </a>
              <Guia />
              <Tour />
              <ThemeToggle side="bottom" align="right" />
            </div>
          </div>
          {/* Mobile: pílulas horizontais no lugar da sidebar */}
          <nav
            aria-label="Principal"
            className="flex gap-1.5 overflow-x-auto px-4 pb-3 md:hidden"
          >
            {NAV_GROUPS.flatMap((g) => g.items).map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex h-7 shrink-0 items-center rounded-full border px-3 text-xs transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border/60 text-muted-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>
        <main className="flex-1 p-4 md:p-6"><MenuContextoProvider links>{children}</MenuContextoProvider></main>
      </div>
    </div>
  );
}
