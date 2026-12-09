'use client';

import { AnimatePresence, motion } from 'motion/react';

/**
 * "Theory ready!" in the board's header once every category has a pick. Pops in with a big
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
          className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 font-mono text-[10px] font-black tracking-wider whitespace-nowrap text-accent-ink uppercase shadow-[0_2px_0_#b8381b]"
          initial={{ scale: 0, rotate: 12, opacity: 0 }}
          animate={{ scale: 1, rotate: [12, -6, 3, 0], opacity: 1 }}
          exit={{ scale: 0, opacity: 0, transition: { duration: 0.15 } }}
          transition={{ type: 'spring', stiffness: 520, damping: 9, delay: 0.35, rotate: { duration: 0.6, delay: 0.35 } }}
        >
          ✨ Theory ready!
        </motion.span>
      )}
    </AnimatePresence>
  );
}
