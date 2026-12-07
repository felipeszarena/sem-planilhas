"use client";

import { motion, useReducedMotion } from "motion/react";

const EASE = [0.16, 1, 0.3, 1] as const;

export function Reveal({
  children,
  className,
  delay = 0,
  y = 32,
}: {
  children: React.ReactNode;
  className?: string;
  /** delay in seconds */
  delay?: number;
  y?: number;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      // Mesmo estado inicial no servidor e no navegador (evita erro de hidratação);
      // com "reduzir movimento", só aparece sem animar.
      transition={reduced ? { duration: 0 } : { duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export function RevealStagger({
  children,
  className,
  stagger = 0.08,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={reduced ? { staggerChildren: 0, duration: 0 } : { staggerChildren: stagger }}
    >
      {children}
    </motion.div>
  );
}

export function RevealItem({
  children,
  className,
  y = 32,
}: {
  children: React.ReactNode;
  className?: string;
  y?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y },
        visible: {
          opacity: 1,
          y: 0,
          transition: reduced ? { duration: 0 } : { duration: 0.9, ease: EASE },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * ConvergeStagger/ConvergeItem — a "scene transition" reveal: items
 * open up (scale in from themselves) and settle into their grid
 * position as the section scrolls into view, staggered across
 * siblings. Same contract as RevealStagger/RevealItem — swap the
 * import to upgrade a card/grid section without touching layout.
 * Best suited to grids of cards/images; plain text and hero copy
 * should keep using Reveal/TextReveal (scale reads oddly on type).
 */
export function ConvergeStagger({
  children,
  className,
  stagger = 0.08,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={reduced ? { staggerChildren: 0, duration: 0 } : { staggerChildren: stagger }}
    >
      {children}
    </motion.div>
  );
}

export function ConvergeItem({
  children,
  className,
  scale = 0.6,
  y = 20,
}: {
  children: React.ReactNode;
  className?: string;
  /** Starting scale — how "closed" the item is before it opens. */
  scale?: number;
  y?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, scale, y },
        visible: {
          opacity: 1,
          scale: 1,
          y: 0,
          transition: reduced ? { duration: 0 } : { duration: 0.8, ease: EASE },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
