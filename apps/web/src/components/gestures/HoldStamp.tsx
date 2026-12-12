'use client';

import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

/** How long the stamp takes to ink up under a held finger or key. */
export const HOLD_MS = 1000;

const R = 46;
const RING = 2 * Math.PI * R;

/**
 * A round rubber stamp you press and hold to fire: a red ring fills around it as it inks up,
 * and letting go early sends nothing.
 *
 * - Touch and pen: press and hold for HOLD_MS.
 * - Keyboard: hold Enter or Space for HOLD_MS.
 * - Mouse, and clicks with no press before them (screen readers, scripted clicks): a plain click
 *   fires straight away, so desktop and tests keep the one-click confirm.
 */
export function HoldStamp({
  label,
  hint,
  testId,
  onFire,
  onProgress,
}: {
  label: string;
  hint?: string;
  testId?: string;
  /** `held` is true when it was inked up by holding (the caller plays the slam then). */
  onFire: (held: boolean) => void;
  onProgress?: (inking: boolean) => void;
}) {
  const ink = useMotionValue(0);
  const offset = useTransform(ink, (v) => RING * (1 - v));
  const run = useRef<AnimationPlaybackControls | null>(null);
  // What started the current press: a hold path, or nothing (then a click fires).
  const holding = useRef<'pointer' | 'key' | null>(null);
  const lastPointer = useRef<string | null>(null);
  const fired = useRef(false);
  const [inking, setInking] = useState(false);

  useEffect(() => () => run.current?.stop(), []);

  const fire = (held: boolean) => {
    if (fired.current) return;
    fired.current = true;
    onFire(held);
  };

  const start = (how: 'pointer' | 'key') => {
    if (fired.current || holding.current) return;
    holding.current = how;
    setInking(true);
    onProgress?.(true);
    run.current?.stop();
    run.current = animate(ink, 1, {
      duration: (HOLD_MS / 1000) * (1 - ink.get()),
      ease: 'linear',
      onComplete: () => {
        if (!holding.current) return;
        holding.current = null;
        setInking(false);
        fire(true);
      },
    });
  };

  const cancel = () => {
    if (!holding.current) return;
    holding.current = null;
    setInking(false);
    onProgress?.(false);
    run.current?.stop();
    run.current = animate(ink, 0, { duration: 0.25, ease: 'easeOut' });
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <motion.button
        type="button"
        data-testid={testId}
        aria-describedby={hint ? `${testId}-hint` : undefined}
        className="relative grid size-[104px] shrink-0 touch-none place-items-center rounded-full select-none [-webkit-touch-callout:none]"
        animate={inking ? { scale: 0.94, y: 2 } : { scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          lastPointer.current = e.pointerType;
          if (e.pointerType === 'mouse' || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start('pointer');
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          if (!e.repeat) start('key');
        }}
        onKeyUp={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          cancel();
        }}
        onBlur={cancel}
        onClick={() => {
          // A touch or pen press is the hold above; its click (on release) means nothing.
          const p = lastPointer.current;
          lastPointer.current = null;
          if (p && p !== 'mouse') return;
          fire(false);
        }}
      >
        {/* The ink ring: fills clockwise from the top while held. */}
        <svg aria-hidden viewBox="0 0 104 104" className="pointer-events-none absolute inset-0 -rotate-90">
          <circle cx="52" cy="52" r={R} fill="none" stroke="currentColor" strokeWidth="5" className="text-line" />
          <motion.circle
            cx="52"
            cy="52"
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={RING}
            style={{ strokeDashoffset: offset }}
            className="text-accent-text"
          />
        </svg>
        {/* The stamp's rubber face: a red ink pad with the word in paper colour. */}
        <span className="grid size-[80px] place-items-center rounded-full border-4 border-double border-accent-ink/50 bg-accent font-mono text-sm font-bold tracking-widest text-accent-ink uppercase shadow-[0_4px_0_rgba(0,0,0,0.35),inset_0_-3px_0_rgba(0,0,0,0.2)]">
          {label}
        </span>
      </motion.button>
      {hint && (
        <span id={`${testId}-hint`} className="font-mono text-[10px] tracking-wide text-muted uppercase">
          {hint}
        </span>
      )}
    </div>
  );
}
