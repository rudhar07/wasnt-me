'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/** Lub-dub: two quick swells, then a rest, once a second. */
const HEARTBEAT = {
  scaleY: [1, 3.4, 1.6, 3, 1, 1],
  opacity: [0.85, 1, 0.9, 1, 0.85, 0.85],
};

/**
 * The thin countdown bar under the top bar. It drains left to right and shifts colour
 * as time runs out: calm green, then amber, then red for the last stretch. In the last
 * ten seconds it beats like a nervous heart, twice as fast in the last three (unless the player wants fewer animations:
 * MotionConfig only stills transforms, and this pulse is mostly opacity).
 */
export function TimerBar({ pct, secs }: { pct: number; secs: number | null }) {
  const fewer = useFewerAnimations();
  const beating = !fewer && secs !== null && secs > 0 && secs <= 10;
  const frantic = beating && secs <= 3;
  const color = barColor(pct, secs);
  return (
    <div className="relative h-1 overflow-x-clip bg-panel-2" aria-hidden>
      <motion.div
        // A fresh beat when it speeds up: motion keeps a running loop on its old tempo otherwise.
        key={frantic ? 'fast' : 'steady'}
        className="h-full transition-[width,background-color] duration-500 ease-linear"
        style={{ width: `${pct}%`, backgroundColor: color, boxShadow: beating ? `0 0 14px 2px ${color}` : undefined }}
        animate={beating ? HEARTBEAT : { scaleY: 1, opacity: 1 }}
        transition={beating ? { duration: frantic ? 0.5 : 1, times: [0, 0.12, 0.24, 0.36, 0.55, 1], repeat: Infinity, ease: 'easeOut' } : { duration: 0.2 }}
      />
      {/* A glowing ember at the burning end of a running clock. */}
      {secs !== null && secs > 0 && (
        <span
          className={`pointer-events-none absolute top-1/2 ${secs <= 10 ? 'size-2.5' : 'size-1.5'} -translate-x-1/2 -translate-y-1/2 rounded-full bg-white transition-[left,box-shadow] duration-500 ease-linear`}
          style={{ left: `${pct}%`, boxShadow: `0 0 6px 2px ${color}` }}
        />
      )}
    </div>
  );
}

/** Green above 60%, sliding to amber by 35%, to red by 15% (and always red in the last ten seconds). */
export function barColor(pct: number, secs: number | null): string {
  if (secs !== null && secs <= 10) return 'var(--color-bad)';
  if (pct >= 60) return 'var(--color-ok)';
  if (pct >= 35) return mix('var(--color-warn)', 'var(--color-ok)', (60 - pct) / 25);
  if (pct >= 15) return mix('var(--color-bad)', 'var(--color-warn)', (35 - pct) / 20);
  return 'var(--color-bad)';
}

function mix(to: string, from: string, t: number): string {
  return `color-mix(in oklab, ${to} ${Math.round(Math.min(1, Math.max(0, t)) * 100)}%, ${from})`;
}
