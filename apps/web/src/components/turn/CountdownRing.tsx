'use client';

import { animate, motion, useMotionValue } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { useEffect } from 'react';
import { useCountdown } from '../ui';

/**
 * A thin ring around a chip's avatar that drains as the turn clock runs down. Driven by a single
 * linear tween from "how much is left right now" to empty, so it costs no re-renders while it runs.
 * `deadline` is server epoch ms; `clockOffset` is server minus local time, as elsewhere.
 */
export function CountdownRing({ deadline, totalSeconds, clockOffset }: { deadline: number; totalSeconds: number; clockOffset: number }) {
  const left = useMotionValue(1);
  useEffect(() => {
    const msLeft = Math.max(0, deadline - (Date.now() + clockOffset));
    left.set(Math.min(1, msLeft / (totalSeconds * 1000)));
    const run = animate(left, 0, { duration: msLeft / 1000, ease: 'linear' });
    return () => run.stop();
  }, [deadline, totalSeconds, clockOffset, left]);
  // The last ten seconds, same threshold as the top bar's timer: the ring turns red, thickens and throbs.
  const secs = useCountdown(deadline, clockOffset);
  const urgent = secs !== null && secs <= 10;
  const reduced = useFewerAnimations();
  const breathe = urgent && !reduced;

  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 36 36"
      className="pointer-events-none absolute -inset-1 size-9 -rotate-90 overflow-visible"
      // Re-keyed every second of the last ten, so the ring throbs once per tick.
      key={breathe ? `tick:${secs}` : 'calm'}
      initial={breathe ? { scale: 1.22 } : false}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 12 }}
    >
      <circle cx="18" cy="18" r="16.5" fill="none" strokeWidth="2" className="stroke-line" />
      <motion.circle
        cx="18"
        cy="18"
        r="16.5"
        fill="none"
        strokeWidth={urgent ? 3.5 : 2}
        strokeLinecap="round"
        className={`transition-[stroke] duration-300 ${urgent ? 'stroke-bad' : 'stroke-accent'}`}
        style={{ pathLength: left }}
        animate={{ opacity: breathe ? [1, 0.45, 1] : 1 }}
        transition={breathe ? { duration: 1, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
      />
    </motion.svg>
  );
}
