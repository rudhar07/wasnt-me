'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * The thin countdown bar under the top bar. It sweeps down smoothly (each second's step eases
 * over the whole second) and shifts colour as time runs out: calm green, amber for the last ten
 * seconds, coral for the last five. In the last five it glows in time with the clock: a glow
 * pulse on its own layer, never a scale loop. With fewer animations the bar steps once a second,
 * keeps its colours and holds a steady glow.
 */
export function TimerBar({ pct, secs }: { pct: number; secs: number | null }) {
  const fewer = useFewerAnimations();
  const glowing = secs !== null && secs > 0 && secs <= 5;
  const pulsing = glowing && !fewer;
  const color = barColor(pct, secs);
  // Every moving part slides (a transform) rather than changing its width or left edge: those
  // made the browser lay the whole page out again on every frame while a clock ran, the biggest
  // steady drain on a phone. A transform the compositor runs on its own.
  const sweep = fewer ? '' : 'transition-[transform,background-color] duration-1000 ease-linear';
  // Slide each full-width layer left by the time already burnt.
  const burnt = { transform: `translateX(${pct - 100}%)` };
  return (
    <div className="relative h-1.5 overflow-x-clip bg-line/40" aria-hidden>
      {glowing && (
        <div className={`absolute inset-0 ${sweep}`} style={burnt}>
          <motion.div
            className="size-full"
            style={{ boxShadow: `0 0 10px 2px ${color}, 0 0 18px 4px ${color}` }}
            initial={{ opacity: pulsing ? 0.2 : 0.7 }}
            animate={pulsing ? { opacity: [0.2, 1, 0.2] } : { opacity: 0.7 }}
            transition={pulsing ? { duration: 1, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
          />
        </div>
      )}
      {/* The bar's window slides left and the cord inside slides back by as much, so the cord
          stays put and only its burning end moves, as when the width shrank. */}
      <div className={`relative h-full overflow-x-clip ${sweep}`} style={burnt}>
        <div
          className={`h-full ${sweep}`}
          style={{
            transform: `translateX(${100 - pct}%)`,
            backgroundColor: color,
            // The unburnt fuse: a twisted cord drawn over the colour.
            backgroundImage: 'repeating-linear-gradient(115deg, rgb(28 26 23 / 0.28) 0 2px, transparent 2px 6px)',
            boxShadow: secs !== null && secs <= 10 ? `0 0 6px 1px ${color}` : undefined,
          }}
        />
      </div>
      {/* A glowing ember at the burning end of a running clock. */}
      {secs !== null && secs > 0 && (
        <div className={`pointer-events-none absolute inset-0 ${sweep}`} style={burnt}>
          <span
            className={`absolute top-1/2 left-full ${secs <= 10 ? 'size-2.5' : 'size-1.5'} -translate-x-1/2 -translate-y-1/2 rounded-full bg-sticky`}
            style={{ boxShadow: `0 0 6px 2px ${color}` }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Green above 60%, sliding to amber by 35%. Amber for the last ten seconds and coral for the
 * last five, whatever the clock length.
 */
export function barColor(pct: number, secs: number | null): string {
  if (secs !== null && secs <= 5) return 'var(--color-accent)';
  if (secs !== null && secs <= 10) return 'var(--color-warn)';
  if (pct >= 60) return 'var(--color-ok)';
  if (pct >= 35) return mix('var(--color-warn)', 'var(--color-ok)', (60 - pct) / 25);
  return 'var(--color-warn)';
}

function mix(to: string, from: string, t: number): string {
  return `color-mix(in oklab, ${to} ${Math.round(Math.min(1, Math.max(0, t)) * 100)}%, ${from})`;
}
