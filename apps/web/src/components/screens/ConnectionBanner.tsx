'use client';

import { AnimatePresence, motion } from 'motion/react';
import { LoadingDots } from './LoadingDots';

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
          <span className="inline-flex items-center justify-center gap-1.5">
            <SignalIcon />
            <span>Connection lost. Reconnecting</span>
            <LoadingDots className="-ml-1.5" />
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Signal bars that fade in turn, like a phone hunting for coverage. */
function SignalIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 12" width="16" height="12" className="shrink-0">
      {[0, 1, 2, 3].map((i) => (
        <motion.rect
          key={i}
          x={i * 4}
          y={9 - i * 3}
          width="3"
          height={3 + i * 3}
          rx="0.8"
          fill="currentColor"
          animate={{ opacity: [0.25, 1, 0.25] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut', delay: i * 0.18 }}
        />
      ))}
    </svg>
  );
}
