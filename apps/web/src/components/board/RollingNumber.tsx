'use client';

import NumberFlow from '@number-flow/react';
import { useFewerAnimations } from '@/lib/motionPref';

/** Spin down when the number falls, up when it climbs. */
const followChange = (prev: number, next: number) => Math.sign(next - prev);

/**
 * A number that rolls digit by digit when it changes. The trend follows the change, so
 * "more to rule out" spins down as it falls and "cracked" spins up as it climbs. The width
 * glides when the digit count changes, so nothing beside it jumps. Screen readers get the
 * settled value. With fewer animations (or in a hidden tab) it just shows the new value.
 */
export function RollingNumber({ value, className = '' }: { value: number; className?: string }) {
  const fewer = useFewerAnimations();
  return (
    <NumberFlow
      value={value}
      trend={followChange}
      animated={!fewer}
      className={`tabular-nums ${className}`}
      style={{ lineHeight: 'inherit' }}
    />
  );
}
