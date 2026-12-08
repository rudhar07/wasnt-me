'use client';

import { motion, useReducedMotion } from 'motion/react';

const STARS = 6;
/** How far the stars fly (px). Small enough to stay inside a 44px cell, so the scrolling
 *  notebook never grows a scrollbar for a moment at its right edge. */
const REACH = 15;

/**
 * A tiny one-shot burst of stars from the centre of its (relative) parent — for a ✓ placed
 * in the Answer? column. Decorative only, skipped for reduced motion.
 */
export function StarBurst({ onDone }: { onDone?: () => void }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {Array.from({ length: STARS }, (_, i) => {
        const a = (i / STARS) * Math.PI * 2 - Math.PI / 2;
        const r = REACH * (i % 2 ? 0.75 : 1);
        return (
          <motion.span
            key={i}
            className="absolute text-[9px] leading-none text-warn"
            initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
            animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: [0, 1.3, 0], opacity: [1, 1, 0], rotate: i % 2 ? 40 : -40 }}
            transition={{ duration: 0.38, ease: 'easeOut' }}
            onAnimationComplete={i === 0 ? onDone : undefined}
          >
            ✦
          </motion.span>
        );
      })}
    </span>
  );
}
