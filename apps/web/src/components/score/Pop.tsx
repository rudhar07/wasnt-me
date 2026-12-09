'use client';

import { useAnimate, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';

/**
 * Wraps a total and gives it a big bounce, in the scoring green, each time `beat` changes while
 * `on` is set. It animates in place rather than remounting, so the count-up inside keeps rolling.
 */
export function Pop({ beat, on, delay = 0, children }: { beat: unknown; on: boolean; delay?: number; children: React.ReactNode }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!on || reduce || !scope.current) return;
    const controls = animate(
      scope.current,
      // A big, rubbery boing in the scoring green.
      { scale: [1, 1.8, 0.85, 1.15, 1], rotate: [0, -6, 4, 0, 0], color: ['var(--color-ok)', 'var(--color-ok)', 'var(--color-ok)', 'var(--color-ok)', 'var(--color-ink)'] },
      { duration: 0.7, delay, ease: 'easeOut', times: [0, 0.3, 0.55, 0.8, 1] },
    );
    return () => controls.stop();
  }, [beat, on, delay, reduce, animate, scope]);
  return (
    <span ref={scope} className="inline-block">
      {children}
    </span>
  );
}
