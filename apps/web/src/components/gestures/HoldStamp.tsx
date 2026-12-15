'use client';

import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { buzz, HAPTICS } from '@/lib/haptics';
import { useFewerAnimations } from '@/lib/motionPref';

/** How long the stamp takes to ink up under a held finger, mouse button or key. */
export const HOLD_MS = 1000;
/** How long a screen reader's first press keeps the stamp armed for the confirming second one. */
export const ARM_MS = 8000;

/** A click this soon after a press went down or up is that press's own click. */
const PRESS_CLICK_MS = 1000;

/**
 * The key that inked the stamp is usually still down as the dialog closes, and it goes on repeating
 * into whatever is there next: it pressed the Accuse button behind the dialog, and skipped the
 * winner's own reveal before it had played. Swallow that one key until it comes up.
 */
function ignoreUntilKeyUp(key: string): void {
  const eat = (e: KeyboardEvent) => {
    if (e.key !== key) return;
    // A fresh press (its release went to another window): not ours any more.
    if (e.type === 'keydown' && !e.repeat) return stop();
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'keyup') stop();
  };
  const stop = () => {
    window.removeEventListener('keydown', eat, true);
    window.removeEventListener('keyup', eat, true);
    window.removeEventListener('blur', stop);
  };
  window.addEventListener('keydown', eat, true);
  window.addEventListener('keyup', eat, true);
  window.addEventListener('blur', stop);
}

/**
 * A phone's screen reader double tap (VoiceOver, TalkBack) sends a made-up press before its click,
 * told apart from a finger by having no size (TalkBack's: a 1px mouse with no pressure).
 */
function isScreenReaderPress(e: React.PointerEvent): boolean {
  if (e.width === 0 && e.height === 0) return true;
  return e.width === 1 && e.height === 1 && e.pressure === 0 && e.pointerType === 'mouse' && /Android/i.test(navigator.userAgent);
}

const R = 46;
const RING = 2 * Math.PI * R;

/**
 * A round rubber stamp you press and hold to fire: a red ring fills around it and its rubber face
 * darkens with ink as it goes, and letting go early sends nothing.
 *
 * - Mouse, touch and pen: press and hold for HOLD_MS. A plain click never fires.
 * - Keyboard: hold Enter or Space for HOLD_MS.
 * - Screen readers (a click with no real press before it): the first one arms the stamp and says so,
 *   and a second one within ARM_MS fires it. Still two deliberate steps, without having to hold.
 *
 * The ring is progress, not decoration, so it fills with Fewer animations too (only the press
 * dip and the drain on letting go are cut).
 */
export function HoldStamp({
  label,
  hint = 'Hold to stamp',
  testId,
  onFire,
  onProgress,
  autoFocus,
}: {
  label: string;
  hint?: string;
  testId?: string;
  /** `held` is true when it was inked up by holding (the caller plays the slam then). */
  onFire: (held: boolean) => void;
  onProgress?: (inking: boolean) => void;
  autoFocus?: boolean;
}) {
  const fewer = useFewerAnimations();
  const ink = useMotionValue(0);
  const offset = useTransform(ink, (v) => RING * (1 - v));
  // The ink pad darkens from the bottom up as it fills.
  const fill = useTransform(ink, (v) => `inset(${(1 - v) * 100}% 0 0 0)`);
  const drain = useRef<AnimationPlaybackControls | null>(null);
  const frame = useRef<number | null>(null);
  // What started the current press: a hold path, or nothing.
  const holding = useRef<'pointer' | 'key' | null>(null);
  // When a press (mouse, touch or pen) last went down or up: the click that follows it means nothing.
  const lastPress = useRef(-Infinity);
  // The press under way came from a screen reader, not a finger or a mouse.
  const virtual = useRef(false);
  const fired = useRef(false);
  const [inking, setInking] = useState(false);
  const [armed, setArmed] = useState(false);
  const armTimer = useRef<number | null>(null);

  const stopFrame = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };

  useEffect(
    () => () => {
      stopFrame();
      drain.current?.stop();
      if (armTimer.current !== null) window.clearTimeout(armTimer.current);
    },
    [],
  );

  const fire = (held: boolean) => {
    if (fired.current) return;
    fired.current = true;
    buzz(HAPTICS.stamp);
    onFire(held);
  };

  // Timed by the clock, not by an animation: it can't be skipped or sped up by motion settings.
  const start = (how: 'pointer' | 'key', key?: string) => {
    if (fired.current || holding.current) return;
    holding.current = how;
    // A real hold takes over from a screen reader's half-done press.
    disarm();
    setInking(true);
    onProgress?.(true);
    buzz(HAPTICS.inking);
    drain.current?.stop();
    const from = ink.get();
    const t0 = performance.now();
    const tick = (now: number) => {
      if (!holding.current) return;
      const v = Math.min(1, from + (now - t0) / HOLD_MS);
      ink.set(v);
      if (v < 1) {
        frame.current = requestAnimationFrame(tick);
        return;
      }
      frame.current = null;
      holding.current = null;
      setInking(false);
      if (key) ignoreUntilKeyUp(key);
      fire(true);
    };
    frame.current = requestAnimationFrame(tick);
  };

  const cancel = () => {
    if (!holding.current) return;
    holding.current = null;
    stopFrame();
    setInking(false);
    onProgress?.(false);
    if (fewer) ink.set(0);
    else drain.current = animate(ink, 0, { duration: 0.25, ease: 'easeOut' });
  };

  // Nobody is holding a stamp they can't see. A background tab also stops the frames but not the
  // clock, so a hold caught by a tab switch came back "held for a second" and fired by itself.
  const cancelRef = useRef(cancel);
  cancelRef.current = cancel;
  useEffect(() => {
    const away = () => cancelRef.current();
    const onHide = () => document.visibilityState === 'hidden' && away();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', away);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', away);
    };
  }, []);

  const disarm = () => {
    if (armTimer.current !== null) window.clearTimeout(armTimer.current);
    armTimer.current = null;
    setArmed(false);
  };

  const shown = armed ? 'Press again to stamp' : inking ? 'Keep holding…' : hint;

  return (
    <div className="flex flex-col items-center gap-1">
      <motion.button
        type="button"
        autoFocus={autoFocus}
        data-testid={testId}
        data-inking={inking || undefined}
        data-armed={armed || undefined}
        aria-describedby={testId ? `${testId}-hint` : undefined}
        className="relative grid size-[104px] shrink-0 touch-none place-items-center rounded-full select-none [-webkit-touch-callout:none]"
        animate={inking && !fewer ? { scale: 0.94, y: 2 } : { scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          // Its click is the one that counts (see onClick), so it's neither a hold nor a press.
          virtual.current = isScreenReaderPress(e);
          if (virtual.current) return;
          lastPress.current = performance.now();
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start('pointer');
        }}
        onPointerUp={() => {
          if (!virtual.current) lastPress.current = performance.now();
          cancel();
        }}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          if (!e.repeat) start('key', e.key);
        }}
        onKeyUp={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          cancel();
        }}
        onBlur={cancel}
        onClick={() => {
          // Any press (mouse, touch, pen) is the hold above; its click on release means nothing.
          if (performance.now() - lastPress.current < PRESS_CLICK_MS) return;
          // No press first: a screen reader's activation. First one arms, the second fires.
          if (armed) {
            disarm();
            fire(false);
            return;
          }
          setArmed(true);
          armTimer.current = window.setTimeout(disarm, ARM_MS);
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
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={RING}
            style={{ strokeDashoffset: offset }}
            className="text-accent-text"
          />
        </svg>
        {/* The stamp's rubber face: a red ink pad with the word in paper colour, soaking darker with
            ink from the bottom up while it's held (armed by a screen reader: a dashed rim). */}
        <span
          className={`relative grid size-[80px] place-items-center overflow-hidden rounded-full border-4 bg-accent font-mono text-sm font-bold tracking-widest text-accent-ink uppercase shadow-[0_4px_0_rgba(0,0,0,0.35),inset_0_-3px_0_rgba(0,0,0,0.2)] ${
            armed ? 'border-dashed border-accent-ink' : 'border-double border-accent-ink/50'
          }`}
        >
          <motion.span aria-hidden className="absolute inset-0 bg-[color-mix(in_srgb,var(--color-red-dark)_65%,var(--color-paper-ink))]" style={{ clipPath: fill }} />
          <span className="relative">{label}</span>
        </span>
      </motion.button>
      {/* Says what to do now: hold, keep holding, or (screen readers) press again. */}
      <span
        id={testId ? `${testId}-hint` : undefined}
        aria-live="polite"
        className={`font-mono text-[11px] tracking-wide uppercase ${inking || armed ? 'text-ink' : 'text-muted'}`}
      >
        {shown}
      </span>
    </div>
  );
}
