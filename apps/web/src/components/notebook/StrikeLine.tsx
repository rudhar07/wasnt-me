'use client';

import { motion } from 'motion/react';

/**
 * A pen stroke drawn left-to-right across its (relative) parent when a card is ruled out,
 * and wiped back when it's reinstated. Already-ruled-out rows start struck, without drawing.
 */
export function StrikeLine({ out }: { out: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute top-1/2 right-0 left-0 h-px origin-left rounded-full bg-muted"
      initial={false}
      animate={{ scaleX: out ? 1 : 0, opacity: out ? 0.85 : 0 }}
      transition={{ duration: out ? 0.3 : 0.18, ease: [0.65, 0, 0.35, 1] }}
    />
  );
}
