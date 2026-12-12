'use client';

import { animate, motion, useMotionValue } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { useEffect } from 'react';
import { useTurnClock } from './useTurnClock';

/** Calm, then amber for the last ten seconds, then coral for the last five. */
function ringColor(secs: number | null): string {
  if (secs !== null && secs <= 5) return 'var(--color-accent)';
  if (secs !== null && secs <= 10) return 'var(--color-warn)';
  return 'var(--color-ok)';
}

/**
 * A thin ring around a chip's avatar that drains as the turn clock runs down, drawn like a
 * circular progress gauge: a faint track with a rounded arc sweeping round it. The sweep is a
 * single linear tween from "how much is left right now" to empty, so it costs no re-renders while
 * it runs. The arc turns amber at ten seconds and coral at five, when it also starts to glow in
 * time with the clock (a drop-shadow pulse, never a scale loop). With fewer animations the arc
 * steps once a second and nothing pulses.
 * `deadline` is server epoch ms; `clockOffset` is server minus local time, as elsewhere.
 */
export function CountdownRing({ deadline, totalSeconds, clockOffset }: { deadline: number; totalSeconds: number; clockOffset: number }) {
  const secs = useTurnClock(deadline, clockOffset);
  const reduced = useFewerAnimations();
  const left = useMotionValue(1);
  useEffect(() => {
    if (reduced) return;
    const msLeft = Math.max(0, deadline - (Date.now() + clockOffset));
    left.set(Math.min(1, msLeft / (totalSeconds * 1000)));
    const run = animate(left, 0, { duration: msLeft / 1000, ease: 'linear' });
    return () => run.stop();
  }, [deadline, totalSeconds, clockOffset, left, reduced]);
  // Fewer animations: no tween, the arc just shows the whole seconds left.
  useEffect(() => {
    if (reduced && secs !== null) left.set(Math.min(1, secs / totalSeconds));
  }, [reduced, secs, totalSeconds, left]);

  const urgent = secs !== null && secs <= 10;
  const glowing = secs !== null && secs > 0 && secs <= 5;
  const color = ringColor(secs);

  return (
    <svg aria-hidden viewBox="0 0 36 36" className="pointer-events-none absolute -inset-1 size-9 -rotate-90 overflow-visible">
      <circle cx="18" cy="18" r="16.5" fill="none" strokeWidth="2" className="stroke-line" />
      {glowing && (
        // The glow sits on its own copy of the arc and only its opacity moves, so the shadow
        // itself is painted once rather than re-blurred every frame.
        <motion.circle
          cx="18"
          cy="18"
          r="16.5"
          fill="none"
          strokeWidth={3.5}
          strokeLinecap="round"
          stroke={color}
          style={{ pathLength: left, filter: `drop-shadow(0 0 3px ${color}) drop-shadow(0 0 6px ${color})` }}
          initial={{ opacity: reduced ? 0.6 : 0.2 }}
          animate={reduced ? { opacity: 0.6 } : { opacity: [0.2, 1, 0.2] }}
          transition={reduced ? { duration: 0 } : { duration: 1, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      <motion.circle
        cx="18"
        cy="18"
        r="16.5"
        fill="none"
        strokeWidth={urgent ? 3.5 : 2}
        strokeLinecap="round"
        stroke={color}
        className={reduced ? undefined : 'transition-[stroke,stroke-width] duration-700 ease-out'}
        style={{ pathLength: left }}
      />
    </svg>
  );
}
