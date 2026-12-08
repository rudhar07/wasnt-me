'use client';

import { motion } from 'motion/react';

/** Three dots bobbing in turn, like someone typing. Reads as a plain ellipsis to screen readers. */
export function TypingDots() {
  return (
    <>
      <span className="sr-only">…</span>
      <span aria-hidden className="ml-0.5 inline-flex gap-[3px] align-baseline">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="inline-block size-[3px] rounded-full bg-current"
            animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }}
          />
        ))}
      </span>
    </>
  );
}
