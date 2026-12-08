'use client';

import { motion } from 'motion/react';
import { useState } from 'react';

/**
 * A little "−N" that slides out and fades whenever `value` goes down, so each bit of
 * progress gets its own moment. Absolutely placed: it never pushes anything around.
 */
export function DropTag({ value }: { value: number }) {
  const [prev, setPrev] = useState(value);
  const [drop, setDrop] = useState<{ id: number; n: number } | null>(null);
  if (value !== prev) {
    setPrev(value);
    if (value < prev) setDrop((d) => ({ id: (d?.id ?? 0) + 1, n: prev - value }));
  }
  if (!drop) return null;
  return (
    <span className="relative inline-block w-0 align-baseline" aria-hidden>
      <motion.span
        key={drop.id}
        className="absolute left-1.5 font-semibold whitespace-nowrap text-ok"
        initial={{ x: 0, opacity: 1 }}
        animate={{ x: 10, opacity: 0 }}
        transition={{ duration: 0.38, ease: 'easeOut' }}
      >
        −{drop.n}
      </motion.span>
    </span>
  );
}
