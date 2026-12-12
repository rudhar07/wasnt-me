'use client';

import { motion, useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * Wraps a button and makes it come alive the moment `ready` turns true: one big "I'm ready!"
 * pop with a shock ring, then a glow that keeps breathing around it until it's pressed (or
 * stops being ready). The pop moves this wrapper once and stops; the breathing only ever
 * moves a glow behind the button, never the button, so it stays still under a pointer.
 */
export function ReadyNudge({ ready, className = '', children }: { ready: boolean; className?: string; children: React.ReactNode }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const ring = useRef<HTMLSpanElement>(null);
  const fewer = useFewerAnimations();
  const was = useRef(ready);
  useEffect(() => {
    const rose = ready && !was.current;
    was.current = ready;
    if (!rose || fewer || !scope.current) return;
    animate(scope.current, { scale: [1, 1.12, 0.94, 1.04, 1] }, { duration: 0.55, times: [0, 0.3, 0.55, 0.8, 1], ease: 'easeOut' });
    if (ring.current) {
      animate(
        ring.current,
        { opacity: [0, 1, 0], boxShadow: ['0 0 0 0 rgb(200 40 30 / 0.9)', '0 0 0 8px rgb(200 40 30 / 0.45)', '0 0 0 22px rgb(200 40 30 / 0)'] },
        { duration: 0.8, ease: 'easeOut' },
      );
    }
  }, [ready, fewer, scope, animate]);
  return (
    <div ref={scope} className={`relative flex ${className}`}>
      {/* The breathing glow, behind the button: it swells and fades in a slow loop. */}
      {ready && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -inset-0.5 rounded-xl bg-accent/40 blur-md"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={fewer ? { opacity: 0.5, scale: 1 } : { opacity: [0.35, 0.9, 0.35], scale: [0.96, 1.08, 0.96] }}
          transition={fewer ? { duration: 0.2 } : { duration: 1.4, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
        />
      )}
      <span className="relative flex flex-1">{children}</span>
      <span ref={ring} className="pointer-events-none absolute inset-0 rounded-lg opacity-0" aria-hidden />
    </div>
  );
}
