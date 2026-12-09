'use client';

import { motion } from 'motion/react';

/** Three dots bouncing in turn, like someone typing. Reads as a plain ellipsis to screen readers. */
export function TypingDots() {
  return (
    <>
      <span className="sr-only">…</span>
      <span aria-hidden className="ml-1 inline-flex gap-1 align-baseline">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="inline-block size-[5px] rounded-full bg-current"
            animate={{ y: [0, -7, 0, 0], scale: [1, 1.3, 0.9, 1], opacity: [0.4, 1, 0.6, 0.4] }}
            transition={{ duration: 0.9, times: [0, 0.35, 0.6, 1], repeat: Infinity, delay: i * 0.14, ease: 'easeOut' }}
          />
        ))}
      </span>
    </>
  );
}
