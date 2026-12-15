'use client';

import { useFewerAnimations } from '@/lib/motionPref';
import { useEffect, useRef, useState } from 'react';
import { subscribe, useTurnClock } from './useTurnClock';

/** Calm, then amber for the last ten seconds, then coral for the last five. */
function ringColor(secs: number | null): string {
  if (secs !== null && secs <= 5) return 'var(--color-accent)';
  if (secs !== null && secs <= 10) return 'var(--color-warn)';
  return 'var(--color-ok)';
}

/**
 * A thin ring around a chip's avatar that drains as the turn clock runs down, drawn like a
 * circular progress gauge: a faint track with a rounded arc sweeping round it. The arc is moved
 * on the clocks' shared quarter-second tick, written straight to the element (no re-render):
 * a step is well under a pixel, so it still reads as a smooth sweep. A CSS animation of the dash
 * offset can't run on the compositor, so it made the browser redraw a frame 60 times a second for
 * the whole turn, which kept a phone busy. The arc turns amber at ten
 * seconds and coral at five, when it also starts to glow in time with the clock (an opacity
 * pulse on a copy of the arc, never a scale loop). With fewer animations the arc steps once a
 * second and nothing pulses.
 * `deadline` is server epoch ms; `clockOffset` is server minus local time, as elsewhere.
 */
export function CountdownRing({ deadline, totalSeconds, clockOffset }: { deadline: number; totalSeconds: number; clockOffset: number }) {
  const secs = useTurnClock(deadline, clockOffset);
  const reduced = useFewerAnimations();
  const urgent = secs !== null && secs <= 10;
  const glowing = secs !== null && secs > 0 && secs <= 5;
  const color = ringColor(secs);
  // Fewer animations: no sweep, the arc just shows the whole seconds left.
  const stepped = !reduced ? null : secs === null ? 0 : 1 - Math.min(1, secs / totalSeconds);
  const timing = { deadline, totalSeconds, clockOffset, stepped };

  return (
    <svg aria-hidden viewBox="0 0 36 36" className="pointer-events-none absolute -inset-1 size-9 -rotate-90 overflow-visible">
      <circle cx="18" cy="18" r="16.5" fill="none" strokeWidth="2" className="stroke-line" />
      {glowing && (
        // The glow sits on its own copy of the arc and only its opacity moves, so the shadow
        // itself is painted once rather than re-blurred every frame.
        <Arc
          // A new deadline (the clock paused and resumed, or a new turn) starts a new sweep.
          key={`glow${deadline}`}
          {...timing}
          glow
          strokeWidth={3.5}
          className={reduced ? 'opacity-60' : undefined}
          style={{ stroke: color, filter: `drop-shadow(0 0 3px ${color}) drop-shadow(0 0 6px ${color})` }}
        />
      )}
      <Arc
        key={`arc${deadline}`}
        {...timing}
        strokeWidth={urgent ? 3.5 : 2}
        className={reduced ? undefined : 'transition-[stroke,stroke-width] duration-700 ease-out'}
        style={{ stroke: color }}
      />
    </svg>
  );
}

/**
 * One arc of the ring. Both arcs read the time on the same tick, so the glow copy that appears at
 * five seconds starts from where the clock is by then and lines up with the main arc.
 */
function Arc({
  deadline,
  totalSeconds,
  clockOffset,
  stepped,
  glow = false,
  strokeWidth,
  className,
  style,
}: {
  deadline: number;
  totalSeconds: number;
  clockOffset: number;
  stepped: number | null;
  glow?: boolean;
  strokeWidth: number;
  className?: string | undefined;
  style: React.CSSProperties;
}) {
  const ref = useRef<SVGCircleElement>(null);
  // How much of the ring is burnt (as a dash offset over a path length of 1: 0 is full, 1 is
  // empty) right now. The first value is drawn with the element; the tick moves it after that.
  const burnt = () => 1 - Math.min(1, Math.max(0, deadline - (Date.now() + clockOffset)) / (totalSeconds * 1000));
  const [from] = useState(burnt);
  useEffect(() => {
    if (stepped !== null) return;
    const draw = () => ref.current?.style.setProperty('stroke-dashoffset', String(burnt()));
    draw();
    return subscribe(draw);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- burnt reads only these
  }, [deadline, totalSeconds, clockOffset, stepped]);
  const motionStyle: React.CSSProperties =
    stepped !== null
      ? { strokeDashoffset: stepped }
      : { strokeDashoffset: from, ...(glow ? { animation: 'countdown-glow 1s ease-in-out infinite' } : {}) };
  return (
    <circle
      ref={ref}
      cx="18"
      cy="18"
      r="16.5"
      fill="none"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      pathLength={1}
      className={className}
      style={{ strokeDasharray: 1, ...style, ...motionStyle }}
    />
  );
}
