'use client';

import NumberFlow from '@number-flow/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * Rolls a score digit by digit from `from` up to `value`, after `delay` seconds, taking about
 * `duration` seconds. Width is held for the final value so nothing beside it shifts as digits
 * appear. With fewer animations, or in a hidden tab, it shows the value straight away.
 */
export function CountUp({ value, from = 0, delay = 0, duration = 0.35 }: { value: number; from?: number; delay?: number; duration?: number }) {
  const fewer = useFewerAnimations();
  const [shown, setShown] = useState(from);

  useEffect(() => {
    // No roll wanted, or nobody watching (a hidden tab would only throttle the timer): land now.
    if (fewer || document.visibilityState !== 'visible') {
      setShown(value);
      return;
    }
    const land = () => setShown(value);
    const timer = window.setTimeout(land, delay * 1000);
    // Tab hidden while waiting: don't leave the old number up behind a throttled timer.
    const onHide = () => {
      if (document.visibilityState !== 'visible') land();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [value, delay, fewer]);

  const ms = Math.round(duration * 1000);
  return (
    <span className="inline-flex justify-end" style={{ minWidth: `${String(value).length}ch` }}>
      <NumberFlow
        // With fewer animations show the real value even before the effect runs.
        value={fewer ? value : shown}
        trend={1}
        animated={!fewer}
        transformTiming={{ duration: ms, easing: 'ease-out' }}
        spinTiming={{ duration: ms, easing: 'ease-out' }}
        className="tabular-nums"
        style={{ lineHeight: 'inherit' }}
      />
    </span>
  );
}
