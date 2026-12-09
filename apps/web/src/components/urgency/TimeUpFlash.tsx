'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { prefersFewerAnimations } from '@/lib/motionPref';

/**
 * A quick red flash over its (relative) parent the moment a countdown reaches zero.
 * Purely decorative: it never takes clicks and flickers out in under a second. Skipped with
 * Fewer animations or reduced motion, since the flicker is opacity that MotionConfig won't still.
 */
export function TimeUpFlash({ secs }: { secs: number | null }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const prev = useRef(secs);
  useEffect(() => {
    const was = prev.current;
    prev.current = secs;
    if (secs === 0 && was !== null && was > 0 && scope.current && !prefersFewerAnimations()) {
      animate(scope.current, { opacity: [0, 0.9, 0.2, 0.75, 0.1, 0.45, 0] }, { duration: 0.85, ease: 'easeOut' });
    }
  }, [secs, scope, animate]);
  return (
    <div
      ref={scope}
      className="pointer-events-none absolute inset-0 bg-gradient-to-b from-bad/10 via-bad/30 to-bad"
      style={{ opacity: 0 }}
      aria-hidden
    />
  );
}
