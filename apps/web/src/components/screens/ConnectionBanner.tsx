'use client';

import { AnimatePresence, motion } from 'motion/react';

/** The strip across the top while the room socket is down. It slides in and out. */
export function ConnectionBanner({ lost }: { lost: boolean }) {
  return (
    <AnimatePresence>
      {lost && (
        <motion.div
          key="banner"
          role="status"
          className="pointer-events-none fixed inset-x-0 top-0 z-[55] bg-warn px-4 py-1 pt-[max(0.25rem,env(safe-area-inset-top))] text-center font-mono text-xs font-semibold text-black shadow-lg"
          initial={{ y: '-100%' }}
          animate={{ y: 0 }}
          exit={{ y: '-100%' }}
          transition={{ type: 'spring', bounce: 0.3, duration: 0.4 }}
        >
          ⚡ Connection lost. Reconnecting…
        </motion.div>
      )}
    </AnimatePresence>
  );
}
