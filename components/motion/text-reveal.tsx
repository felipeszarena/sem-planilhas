"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Headline reveal: each unit (palavra ou caractere) desliza pra cima saindo
 * de um clip overflow-hidden, com blur-to-sharp junto (ligado por padrão) —
 * conforme entra no viewport, staggered.
 */
export function TextReveal({
  text,
  className,
  as: Tag = "h2",
  delay = 0,
  once = true,
  splitBy = "words",
  staggerDelay,
  duration = 0.8,
  blur = true,
  blurAmount = 10,
}: {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  /** Atraso antes do primeiro item começar a animar. */
  delay?: number;
  once?: boolean;
  /** Granularidade do stagger — palavras (padrão) ou caracteres. */
  splitBy?: "words" | "characters";
  /** Intervalo entre cada item. Padrão: 0.045s (palavras) / 0.018s (caracteres). */
  staggerDelay?: number;
  /** Duração da transição de cada item. */
  duration?: number;
  /** Transição blur-to-sharp junto com o slide. */
  blur?: boolean;
  /** Intensidade do blur inicial, em px. */
  blurAmount?: number;
}) {
  const reduced = useReducedMotion();
  const MotionTag = motion.create(Tag);
  const units = splitBy === "characters" ? [...text] : text.split(" ");
  const stagger = staggerDelay ?? (splitBy === "characters" ? 0.018 : 0.045);

  return (
    <MotionTag
      className={cn("text-balance", className)}
      initial="hidden"
      whileInView="visible"
      viewport={{ once, margin: "0px 0px -10% 0px" }}
      transition={reduced ? { staggerChildren: 0, delayChildren: 0 } : { staggerChildren: stagger, delayChildren: delay }}
      aria-label={text}
    >
      {units.map((unit, i) => (
        <span key={`${unit}-${i}`}>
          <span
            className="inline-block overflow-hidden pb-[0.1em] -mb-[0.1em] align-bottom"
            aria-hidden
          >
            <motion.span
              className="inline-block"
              variants={{
                hidden: {
                  y: "110%",
                  filter: blur ? `blur(${blurAmount}px)` : "none",
                },
                visible: {
                  y: 0,
                  filter: "blur(0px)",
                  transition: reduced ? { duration: 0 } : { duration, ease: EASE },
                },
              }}
            >
              {unit === " " ? " " : unit}
            </motion.span>
          </span>
          {/* Espaço FORA da caixa overflow-hidden: um espaço como último
              filho dentro dela colapsa pra largura zero (trailing
              whitespace), e as palavras ficavam grudadas. */}
          {splitBy === "words" && i < units.length - 1 ? " " : null}
        </span>
      ))}
    </MotionTag>
  );
}
