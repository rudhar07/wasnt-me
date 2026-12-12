'use client';

import { AnimatePresence, motion } from 'motion/react';

/**
 * A red rubber-stamped "SOLVED"  beside a category's name once the notes leave it one card.
 * Slaps on from nothing with a big overshoot and a tilt; already there on arrival, it just sits.
 * Decorative: the "1 left" beside it already says the same thing to screen readers.
 */
export function SolvedBadge({ on }: { on: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {on && (
        <motion.span
          key="solved"
          aria-hidden
          className="ml-2 inline-block rounded-[3px] border-2 border-accent px-1.5 py-0.5 align-middle font-mono text-[10px] leading-none font-black tracking-[0.15em] text-accent-text opacity-90 mix-blend-multiply"
          initial={{ scale: 2.4, rotate: -25, opacity: 0 }}
          animate={{ scale: 1, rotate: -7, opacity: 1 }}
          exit={{ scale: 0, opacity: 0, transition: { duration: 0.15 } }}
          transition={{ type: 'spring', stiffness: 500, damping: 8, delay: 0.15 }}
        >
          SOLVED
        </motion.span>
      )}
    </AnimatePresence>
  );
}
