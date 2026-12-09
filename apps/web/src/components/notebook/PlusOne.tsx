'use client';

import { motion } from 'motion/react';
import { useState } from 'react';

/**
 * A little "+1 ruled out" that floats up out of its (relative) parent each time `on` flips
 * from false to true, like points in a game. Never on first render, so a notebook that opens
 * with cards already crossed off stays calm. Decorative: hidden from screen readers (the
 * ruled-out count and progress bar already say it) and never takes clicks.
 */
export function PlusOne({ on, text = '+1 ruled out' }: { on: boolean; text?: string }) {
  const [was, setWas] = useState(on);
  const [n, setN] = useState(0);
  if (on !== was) {
    setWas(on);
    if (on) setN((k) => k + 1);
  }
  if (!n) return null;
  return (
    <motion.span
      key={n}
      aria-hidden
      className="pointer-events-none absolute top-0 right-1 z-10 font-mono text-[11px] font-black whitespace-nowrap text-ok [text-shadow:0_1px_0_rgb(0_0_0/0.6)]"
      initial={{ y: 6, scale: 0.4, opacity: 0 }}
      animate={{ y: [6, -4, -22], scale: [0.4, 1.25, 1], opacity: [0, 1, 1, 0] }}
      transition={{ duration: 1, times: [0, 0.25, 1], ease: 'easeOut', opacity: { duration: 1, times: [0, 0.15, 0.7, 1] } }}
    >
      {text}
    </motion.span>
  );
}
