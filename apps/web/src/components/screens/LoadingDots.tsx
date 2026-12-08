'use client';

import { motion } from 'motion/react';

/**
 * Three dots that hop one after another, standing in for a trailing "…".
 * Screen readers just hear the ellipsis.
 */
export function LoadingDots({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-end ${className}`}>
      <span className="sr-only">…</span>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          aria-hidden
          className="inline-block"
          animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }}
        >
          .
        </motion.span>
      ))}
    </span>
  );
}

/** Split a trailing ellipsis off a label so the dots can be animated instead. */
export function splitEllipsis(text: string): { base: string; dots: boolean } {
  const m = /(…|\.\.\.)$/.exec(text);
  return m ? { base: text.slice(0, -m[0].length), dots: true } : { base: text, dots: false };
}
