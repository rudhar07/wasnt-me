'use client';

import { useAnimate, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { RollingNumber } from './RollingNumber';

/** "N left" pill on a category heading: how many of its cards could still be the answer. */
export function LeftPill({ left }: { left: number }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const reduce = useReducedMotion();
  const shown = useRef(left);
  useEffect(() => {
    if (shown.current === left) return;
    shown.current = left;
    if (reduce) return;
    // A quick squeeze as the count drops: the pill visibly tightens, then settles.
    animate(scope.current, { scale: [1, 0.8, 1.06, 1] }, { duration: 0.32, ease: 'easeOut' });
  }, [left, animate, scope, reduce]);
  return (
    <span
      ref={scope}
      className="ml-2 inline-flex origin-left items-center rounded-full border border-line bg-panel px-1.5 py-px align-middle font-mono text-[9px] tracking-normal normal-case tabular-nums text-muted"
    >
      <RollingNumber value={left} />
      &nbsp;left
    </span>
  );
}
