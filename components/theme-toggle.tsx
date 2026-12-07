"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type Theme } from "@/lib/theme-context";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

const OPTIONS: { key: Theme; label: string; icon: typeof Sun }[] = [
  { key: "light", label: "Claro", icon: Sun },
  { key: "dark", label: "Escuro", icon: Moon },
  { key: "system", label: "Sistema", icon: Monitor },
];

/**
 * Toggle de tema (claro/escuro/sistema) — mesmo idioma do seletor de
 * idioma do site-header (botão + painel ancorado). `side` controla se o
 * painel abre para baixo (headers) ou para cima (rodapés de sidebar).
 */
export function ThemeToggle({
  align = "right",
  side = "bottom",
  className,
}: {
  align?: "left" | "right";
  side?: "top" | "bottom";
  className?: string;
}) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const CurrentIcon =
    theme === "system" ? Monitor : resolvedTheme === "dark" ? Moon : Sun;

  return (
    <div className={cn("relative", className)} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Tema"
        title="Tema"
        className="flex items-center justify-center gap-1.5 rounded-full p-1.5 max-sm:size-9 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      >
        <CurrentIcon className="h-3.5 w-3.5" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: side === "bottom" ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: side === "bottom" ? 6 : -6, scale: 0.98 }}
            transition={{ duration: 0.25, ease: EASE }}
            className={cn(
              "absolute z-50 w-36 overflow-hidden rounded-2xl border border-border/60 bg-popover/90 p-1 shadow-xl backdrop-blur-xl",
              side === "bottom" ? "top-full mt-3" : "bottom-full mb-3",
              align === "right" ? "right-0" : "left-0"
            )}
          >
            {OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = theme === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => {
                    setTheme(option.key);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-secondary",
                    active ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {option.label}
                  {active && <span className="ml-auto">·</span>}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
