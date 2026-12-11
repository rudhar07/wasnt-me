'use client';

import NumberFlow from '@number-flow/react';
import { animate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';

/** From here down, every tick also punches the number out big. */
const POP_FROM = 3;

/**
 * A countdown that rolls down digit by digit each time it ticks, like an old flip counter.
 * In the last three seconds each tick also pops the whole number out big. With `roll` off
 * (or fewer animations, or a hidden tab) the number just changes in place.
 * Width is held at the widest value seen, so "10s" turning into "9s" doesn't shift the bar.
 */
export function RollingNumber({ value, roll = true }: { value: number; roll?: boolean }) {
  const fewer = useFewerAnimations();
  const moving = roll && !fewer;
  const popRef = useRef<HTMLSpanElement>(null);

  // Hold the width of the widest number seen, so the bar beside it never jumps.
  const widest = useRef(0);
  widest.current = Math.max(widest.current, String(value).length);

  useEffect(() => {
    const el = popRef.current;
    if (!moving || !el || value <= 0 || value > POP_FROM) return;
    // A hidden tab would freeze the pop at full size until it came back: skip it there.
    if (document.visibilityState !== 'visible') return;
    const controls = animate(
      el,
      { scale: [2.1, 1], rotate: [value % 2 ? -10 : 10, 0] },
      { type: 'spring', stiffness: 600, damping: 12 },
    );
    return () => {
      // Never leave it stuck mid-pop if the next tick (or "fewer") cuts in.
      controls.stop();
      el.style.transform = '';
    };
  }, [value, moving]);

  return (
    <span
      ref={popRef}
      className="inline-flex origin-center justify-end"
      style={{ minWidth: `${widest.current}ch` }}
    >
      <NumberFlow
        value={value}
        trend={-1}
        animated={moving}
        className="tabular-nums"
        style={{ lineHeight: 'inherit' }}
      />
    </span>
  );
}
