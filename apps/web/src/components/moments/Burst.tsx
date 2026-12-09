'use client';

import { motion, useReducedMotion } from 'motion/react';

/**
 * A one-shot ring that bursts out from the centre of its (relative) parent. Decorative only:
 * no pointer events, hidden from screen readers, and skipped for reduced motion.
 */
export function Burst({ delay = 0, color = 'var(--color-accent)', reach = 1.9 }: { delay?: number; color?: string; reach?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <motion.span
        className="absolute size-28 rounded-full border-4"
        style={{ borderColor: color }}
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, reach], opacity: [0.9, 0] }}
        transition={{ duration: 0.5, ease: 'easeOut', delay }}
      />
    </span>
  );
}

const SPARKS = 8;

/** Little sparks that pop outward from the centre of the (relative) parent, once. */
export function Sparkles({ delay = 0, color = 'var(--color-warn)', reach = 90 }: { delay?: number; color?: string; reach?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {Array.from({ length: SPARKS }, (_, i) => {
        const a = (i / SPARKS) * Math.PI * 2 + 0.3;
        // Alternate long and short sparks so the burst doesn't look like a perfect clock face.
        const r = reach * (i % 2 ? 0.7 : 1);
        return (
          <motion.span
            key={i}
            className="absolute size-2 rotate-45 rounded-[2px]"
            style={{ background: color }}
            initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
            animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.6, scale: [0, 1.2, 0], opacity: [1, 1, 0] }}
            transition={{ duration: 0.55, ease: 'easeOut', delay }}
          />
        );
      })}
    </span>
  );
}
