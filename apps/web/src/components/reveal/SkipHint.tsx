'use client';

import { AnimatePresence, motion } from 'motion/react';

/** A quiet "tap to skip" at the bottom of the screen while the reveal plays. Never blocks taps. */
export function SkipHint({ show }: { show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.p
          aria-hidden
          className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[52] text-center font-mono text-[11px] tracking-[0.2em] text-muted uppercase"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.8, transition: { delay: 0.4, duration: 0.3 } }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
        >
          Tap to skip
        </motion.p>
      )}
    </AnimatePresence>
  );
}
