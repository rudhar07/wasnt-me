'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Ink } from '@/components/icons/Ink';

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
          initial={{ opacity: 0, y: 30, scale: 0.4, rotate: -6 }}
          animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, y: 6, transition: { duration: 0.25 } }}
          transition={{ type: 'spring', stiffness: 460, damping: 10 }}
          role="status"
        >
          <span className="relative -rotate-1 bg-sticky px-3 py-1.5 font-hand text-base leading-tight text-ink shadow-[0_3px_6px_rgb(28_26_23/0.3)]">
            <motion.span
              className="inline-block"
              animate={{ y: [0, -5, 0], rotate: [0, -12, 0] }}
              transition={{ duration: 0.6, repeat: 4, repeatDelay: 0.3, delay: 0.3, ease: 'easeInOut' }}
            >
              <Ink name="point" />
            </motion.span>{' '}
            {text}
            <span className="absolute -bottom-1 left-1/2 size-2 -translate-x-1/2 rotate-45 border-r border-b border-accent/50 bg-panel" aria-hidden />
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
