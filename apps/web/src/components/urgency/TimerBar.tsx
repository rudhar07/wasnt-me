'use client';

/**
 * The thin countdown bar under the top bar. It drains left to right and shifts colour
 * as time runs out: calm green, then amber, then red for the last stretch.
 */
export function TimerBar({ pct, secs }: { pct: number; secs: number | null }) {
  return (
    <div className="relative h-1 bg-panel-2" aria-hidden>
      <div
        className="h-full transition-[width,background-color] duration-500 ease-linear"
        style={{ width: `${pct}%`, backgroundColor: barColor(pct, secs) }}
      />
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
