'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';

/**
 * Wraps a button and gives it one "I'm ready!" hop and glow the moment `ready` turns true.
 * The hop moves this wrapper, never the button itself, so the button keeps its own press
 * styles, and it plays once and stops (nothing keeps moving under a pointer).
 */
export function ReadyNudge({ ready, className = '', children }: { ready: boolean; className?: string; children: React.ReactNode }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const glow = useRef<HTMLSpanElement>(null);
  const was = useRef(ready);
  useEffect(() => {
    const rose = ready && !was.current;
    was.current = ready;
    if (!rose || !scope.current) return;
    animate(scope.current, { scale: [1, 1.06, 0.98, 1.015, 1] }, { duration: 0.5, ease: 'easeOut' });
    if (glow.current) {
      animate(
        glow.current,
        { opacity: [0, 1, 0], boxShadow: ['0 0 0 0 rgb(255 90 54 / 0.7)', '0 0 0 6px rgb(255 90 54 / 0.35)', '0 0 0 14px rgb(255 90 54 / 0)'] },
        { duration: 0.8, ease: 'easeOut' },
      );
    }
  }, [ready, scope, animate]);
  return (
    <div ref={scope} className={`relative flex ${className}`}>
      {children}
      <span ref={glow} className="pointer-events-none absolute inset-0 rounded-lg opacity-0" aria-hidden />
    </div>
  );
}
