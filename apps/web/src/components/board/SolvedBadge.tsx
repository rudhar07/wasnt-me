'use client';

import { AnimatePresence, motion } from 'motion/react';

/**
 * A chunky green "SOLVED!" sticker beside a category's name once the notes leave it one card.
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
          className="ml-2 inline-block rounded-full bg-ok px-2 py-0.5 align-middle text-[10px] leading-none font-black tracking-wider text-bg shadow-[0_2px_0_rgb(0_0_0/0.35)]"
          initial={{ scale: 0, rotate: -25, opacity: 0 }}
          animate={{ scale: 1, rotate: -4, opacity: 1 }}
          exit={{ scale: 0, opacity: 0, transition: { duration: 0.15 } }}
          transition={{ type: 'spring', stiffness: 500, damping: 8, delay: 0.15 }}
        >
          SOLVED!
        </motion.span>
      )}
    </AnimatePresence>
  );
}
