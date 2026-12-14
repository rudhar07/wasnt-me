'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { RED, withAlpha } from '@/lib/palette';

/**
 * Wraps a button and makes it come alive the moment `ready` turns true: one big "I'm ready!"
 * pop with a shock ring, then a glow that breathes around it a few times and then stays lit
 * until it's pressed (or stops being ready). The pop moves this wrapper once and stops; the
 * breathing only ever moves a glow behind the button, never the button, so it stays still
 * under a pointer. The breaths are a plain opacity/transform animation the compositor runs on
 * its own (no script work per frame), and they end, so a player who waits isn't paying for them.
 */
const BREATHS = 5;

export function ReadyNudge({ ready, className = '', children }: { ready: boolean; className?: string; children: React.ReactNode }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const ring = useRef<HTMLSpanElement>(null);
  const glow = useRef<HTMLSpanElement>(null);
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
        { opacity: [0, 1, 0], boxShadow: [`0 0 0 0 ${withAlpha(RED, 0.9)}`, `0 0 0 8px ${withAlpha(RED, 0.45)}`, `0 0 0 22px ${withAlpha(RED, 0)}`] },
        { duration: 0.8, ease: 'easeOut' },
      );
    }
  }, [ready, fewer, scope, animate]);
  useEffect(() => {
    const el = glow.current;
    if (!ready || !el?.animate) return;
    // Fade in, breathe a few times, settle on a steady glow. Fewer animations: just the steady glow.
    const steady = { opacity: 0.5, transform: 'scale(1)' };
    if (fewer) {
      const a = el.animate([{ opacity: 0, transform: 'scale(1)' }, steady], { duration: 200, fill: 'forwards' });
      return () => a.cancel();
    }
    const a = el.animate(
      [
        { opacity: 0, transform: 'scale(0.9)' },
        ...Array.from({ length: BREATHS }, () => [
          { opacity: 0.35, transform: 'scale(0.96)' },
          { opacity: 0.9, transform: 'scale(1.08)' },
        ]).flat(),
        steady,
      ],
      { duration: 500 + BREATHS * 1400, easing: 'ease-in-out', fill: 'forwards' },
    );
    return () => a.cancel();
  }, [ready, fewer]);
  return (
    <div ref={scope} className={`relative flex ${className}`}>
      {/* The breathing glow, behind the button: it swells and fades a few times, then stays lit. */}
      {ready && (
        <span
          ref={glow}
          aria-hidden
          className="pointer-events-none absolute -inset-0.5 rounded-xl bg-accent/40 opacity-0 blur-md"
        />
      )}
      <span className="relative flex flex-1">{children}</span>
      <span ref={ring} className="pointer-events-none absolute inset-0 rounded-lg opacity-0" aria-hidden />
    </div>
  );
}
