'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { LoadingDots } from './LoadingDots';

/** How long the green "Back online" strip lingers after a reconnect. */
const BACK_ONLINE_MS = 1600;
// The theme's warn and ok colours, as literals so motion can tween between them.
const WARN = '#ffb020';
const OK = '#3ddc97';

/**
 * The strip across the top while the room socket is down. It slides in, and on reconnect
 * it turns green for a moment (the "Connection lost" text goes straight away) then slides off.
 */
export function ConnectionBanner({ lost }: { lost: boolean }) {
  const [wasLost, setWasLost] = useState(lost);
  const [back, setBack] = useState(false);
  // Adjust during render (not in an effect) so the green state lands in the same paint.
  if (lost !== wasLost) {
    setWasLost(lost);
    setBack(!lost);
  }
  useEffect(() => {
    if (!back) return;
    const t = setTimeout(() => setBack(false), BACK_ONLINE_MS);
    return () => clearTimeout(t);
  }, [back]);

  return (
    <AnimatePresence>
      {(lost || back) && (
        <motion.div
          key="banner"
          role="status"
          className="pointer-events-none fixed inset-x-0 top-0 z-[55] px-4 py-1 pt-[max(0.25rem,env(safe-area-inset-top))] text-center font-mono text-xs font-semibold text-black shadow-lg"
          initial={{ y: '-100%', backgroundColor: WARN }}
          animate={{ y: 0, backgroundColor: lost ? WARN : OK }}
          exit={{ y: '-100%' }}
          transition={{ type: 'spring', bounce: 0.5, duration: 0.5, backgroundColor: { duration: 0.25 } }}
        >
          {lost ? (
            <span className="inline-flex items-center justify-center gap-1.5">
              <SignalIcon />
              <span>Connection lost. Reconnecting</span>
              <LoadingDots className="-ml-1.5" />
            </span>
          ) : (
            <motion.span
              key="back"
              className="inline-flex items-center justify-center gap-1.5"
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', bounce: 0.6, duration: 0.45 }}
            >
              <CheckIcon />
              <span>Back online</span>
            </motion.span>
          )}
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

/** A tick that draws itself in. */
function CheckIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" width="14" height="14" className="shrink-0">
      <motion.path
        d="M3 8.5 L6.5 12 L13 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.3, delay: 0.1, ease: 'easeOut' }}
      />
    </svg>
  );
}
