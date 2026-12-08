'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';

/**
 * A little speech bubble that bounces in above the action bar after `after` ms of nothing
 * happening, then fades away again. Give it a `key` that changes on activity to restart the
 * wait. It floats over the board (no layout shift) and never takes clicks.
 */
export function IdleHint({ text, after = 15_000, stay = 6_000 }: { text: string; after?: number; stay?: number }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const on = window.setTimeout(() => setShown(true), after);
    const off = window.setTimeout(() => setShown(false), after + stay);
    return () => {
      window.clearTimeout(on);
      window.clearTimeout(off);
    };
  }, [after, stay]);
  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-full z-10 mb-3 flex justify-center"
          initial={{ opacity: 0, y: 16, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, transition: { duration: 0.25 } }}
          transition={{ type: 'spring', stiffness: 420, damping: 13 }}
          role="status"
        >
          <span className="relative rounded-full border border-accent/50 bg-panel px-3 py-1.5 font-mono text-xs text-ink shadow-lg shadow-black/40">
            👆 {text}
            <span className="absolute -bottom-1 left-1/2 size-2 -translate-x-1/2 rotate-45 border-r border-b border-accent/50 bg-panel" aria-hidden />
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
