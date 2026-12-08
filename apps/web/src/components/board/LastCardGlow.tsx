'use client';

import { AnimatePresence, motion } from 'motion/react';

/**
 * A soft green ring that breathes around the last card standing in a category, until you pick it.
 * It sits over the card's edge, ignores the pointer, and only animates opacity (cheap to run forever).
 */
export function LastCardGlow({ on }: { on: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {on && (
        <motion.span
          key="glow"
          aria-hidden
          className="pointer-events-none absolute -inset-px rounded-lg"
          // Snaps in from slightly wide, like a spotlight finding its mark.
          initial={{ opacity: 0, scale: 1.06 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        >
          <span className="block size-full animate-pulse rounded-lg shadow-[0_0_14px_-2px_var(--color-ok)] ring-2 ring-ok/60 [animation-duration:2.4s]" />
        </motion.span>
      )}
    </AnimatePresence>
  );
}
