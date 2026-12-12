'use client';

import { AnimatePresence, motion } from 'motion/react';

/**
 * A red "Theory ready!" rubber stamp in the board's header once every category has a pick. Slams down with a big
 * overshoot (timed to land with the wave of picked cards) and gives a little wiggle.
 * Decorative: the Make theory button is what tells a screen reader it's ready.
 */
export function ReadyPill({ on }: { on: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {on && (
        <motion.span
          key="ready"
          aria-hidden
          className="inline-flex items-center gap-1 rounded-[3px] border-2 border-accent px-1.5 py-0.5 font-mono text-[10px] font-black tracking-wider whitespace-nowrap text-accent-text uppercase opacity-90 mix-blend-multiply"
          initial={{ scale: 2.2, rotate: 12, opacity: 0 }}
          animate={{ scale: 1, rotate: [12, -6, 3, -4], opacity: 1 }}
          exit={{ scale: 0, opacity: 0, transition: { duration: 0.15 } }}
          transition={{ type: 'spring', stiffness: 520, damping: 9, delay: 0.35, rotate: { duration: 0.6, delay: 0.35 } }}
        >
          Theory ready!
        </motion.span>
      )}
    </AnimatePresence>
  );
}
