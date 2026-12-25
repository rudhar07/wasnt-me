'use client';

import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { playIfOn } from '@/lib/sound';

/** Seconds after the verdict lands before the streak stamp comes down (the winner's line is in by then). */
const AFTER = 0.75;

/** The blot under the stamp grows with the streak: ×2 a dab, ×5 and up a proper splash. */
export function smudgeScale(count: number): number {
  return Math.min(1 + (count - 2) * 0.35, 2.2);
}

/** Flecks of spattered ink round the blot, more of them the longer the streak (none for ×2). */
const FLECKS = [
  { x: -58, y: -14, s: 5 },
  { x: 54, y: 16, s: 4 },
  { x: -44, y: 20, s: 3 },
  { x: 64, y: -12, s: 6 },
  { x: -70, y: 4, s: 4 },
  { x: 40, y: -22, s: 3 },
];

/**
 * "CASE CLOSED ×3": a rubber stamp that thumps down on the corner of the winner's line when the
 * same person has cracked cases back to back in this room, over a smear of red ink that spreads
 * wider the longer the run. Its room is kept from the start, so nothing jumps when it lands.
 * Decorative and never in the way (no taps, hidden from screen readers: the winner's line says it
 * in words). Seen before, skipped, or with fewer animations, it is simply there.
 */
export function StreakStamp({ count, show, instant, soundOn }: { count: number; show: boolean; instant: boolean; soundOn: boolean }) {
  if (count < 2) return null;
  return (
    <span aria-hidden className="pointer-events-none relative z-10 -mt-2 flex min-h-6 justify-end pr-1" data-testid="streak-stamp">
      {show && <Thump count={count} instant={instant} soundOn={soundOn} />}
    </span>
  );
}

function Thump({ count, instant, soundOn }: { count: number; instant: boolean; soundOn: boolean }) {
  const fewer = useFewerAnimations();
  // Decided once, as it mounts: motion's `initial` must not change afterwards.
  const [still] = useState(() => instant || fewer);
  useEffect(() => {
    if (still || !soundOn) return;
    const t = window.setTimeout(() => playIfOn('stamp'), (AFTER + 0.1) * 1000);
    return () => window.clearTimeout(t);
    // Once, as it comes down.
  }, []);
  const spread = smudgeScale(count);
  const flecks = FLECKS.slice(0, Math.min(count - 2, FLECKS.length));
  return (
    <span className="relative flex items-center justify-center">
      {/* The ink that squeezed out from under it. */}
      <motion.span
        className="absolute h-10 w-32 rounded-[50%]"
        style={{ background: 'radial-gradient(closest-side, color-mix(in srgb, var(--color-accent) 60%, transparent), color-mix(in srgb, var(--color-accent) 22%, transparent) 60%, transparent)' }}
        initial={still ? false : { scale: 0.2, opacity: 0 }}
        animate={{ scale: spread, opacity: 1 }}
        transition={still ? { duration: 0 } : { delay: AFTER + 0.08, duration: 0.45, ease: [0.2, 0.8, 0.3, 1] }}
      />
      {flecks.map((f, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-accent"
          style={{ width: f.s, height: f.s }}
          initial={still ? false : { x: 0, y: 0, scale: 0, opacity: 0 }}
          animate={{ x: f.x * (0.8 + spread * 0.2), y: f.y, scale: 1, opacity: 0.7 }}
          transition={still ? { duration: 0 } : { delay: AFTER + 0.08, duration: 0.3, ease: 'easeOut' }}
        />
      ))}
      {/* Comes down from above and thumps: squash, a jolt back, then rests at a slant. */}
      <motion.span
        className="relative block rounded-sm border-2 border-accent bg-panel/80 px-1.5 py-px font-mono text-[11px] font-black tracking-[0.16em] whitespace-nowrap text-accent-text uppercase"
        initial={still ? false : { scale: 2.6, opacity: 0, rotate: -22 }}
        animate={{ scale: still ? 1 : [2.6, 0.86, 1.08, 1], opacity: 1, rotate: 8 }}
        transition={
          still
            ? { duration: 0 }
            : {
                delay: AFTER,
                scale: { delay: AFTER, duration: 0.36, times: [0, 0.4, 0.7, 1], ease: 'easeOut' },
                rotate: { delay: AFTER, duration: 0.18, ease: 'easeIn' },
                opacity: { delay: AFTER, duration: 0.06 },
              }
        }
      >
        Case closed ×{count}
      </motion.span>
    </span>
  );
}
