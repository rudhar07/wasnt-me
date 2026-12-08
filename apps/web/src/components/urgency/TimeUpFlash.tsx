'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';

/**
 * A quick red flash over its (relative) parent the moment a countdown reaches zero.
 * Purely decorative: it never takes clicks and fades out in half a second.
 */
export function TimeUpFlash({ secs }: { secs: number | null }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const prev = useRef(secs);
  useEffect(() => {
    const was = prev.current;
    prev.current = secs;
    if (secs === 0 && was !== null && was > 0 && scope.current) {
      animate(scope.current, { opacity: [0, 0.55, 0.15, 0.4, 0] }, { duration: 0.55, ease: 'easeOut' });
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
