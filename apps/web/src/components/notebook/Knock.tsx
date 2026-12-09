'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * Knocks its contents sideways, like a stamp hitting the page, each time `on` flips from false
 * to true (never on first render). Only this wrapper moves; it takes no clicks of its own.
 */
export function Knock({ on, className = '', children }: { on: boolean; className?: string; children: React.ReactNode }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const fewer = useFewerAnimations();
  const was = useRef(on);
  useEffect(() => {
    const rose = on && !was.current;
    was.current = on;
    if (!rose || fewer || !scope.current) return;
    animate(scope.current, { x: [0, 7, -5, 3, -1, 0], scale: [1, 0.92, 1.04, 1] }, { duration: 0.42, ease: 'easeOut' });
  }, [on, fewer, animate, scope]);
  return (
    <span ref={scope} className={`inline-flex origin-left ${className}`}>
      {children}
    </span>
  );
}
