'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi } from '../Mascot';

/** True once you've been alone in the room for a while; it never fires a second time. */
export function useLonelyNudge(alone: boolean, afterMs = 8000): boolean {
  const [nudged, setNudged] = useState(false);
  useEffect(() => {
    if (!alone || nudged) return;
    const t = window.setTimeout(() => setNudged(true), afterMs);
    return () => window.clearTimeout(t);
  }, [alone, nudged, afterMs]);
  return nudged;
}

/** Wraps one invite button so the row can jump and wiggle, each a beat after the last. */
export function Wiggle({ on, index, children }: { on: boolean; index: number; children: React.ReactNode }) {
  return (
    <motion.div
      className="grid min-w-0"
      initial={false}
      animate={on ? { rotate: [0, -6, 5, -3, 0], y: [0, -6, 0, -2, 0] } : { rotate: 0, y: 0 }}
      transition={{ duration: 0.75, delay: index * 0.12, ease: 'easeInOut' }}
    >
      {children}
    </motion.div>
  );
}

/**
 * A small prompt under the invite buttons while you're still waiting on your first guest. It
 * unfolds into place; with fewer animations it's just there (height and fade aren't transforms,
 * so MotionConfig alone would still run them).
 */
export function LonelyHint({ show }: { show: boolean }) {
  const fewer = useFewerAnimations();
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.p
          key="hint"
          className="overflow-hidden font-hand text-lg leading-tight text-pen"
          initial={fewer ? false : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={fewer ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, height: 0 }}
          transition={{ duration: 0.25 }}
        >
          <span className="flex items-center justify-center gap-2 pt-3">
            <Alibi size={32} mood="shrug" animated title={null} />
            It’s quiet in here. Send the link to your crew.
          </span>
        </motion.p>
      )}
    </AnimatePresence>
  );
}
