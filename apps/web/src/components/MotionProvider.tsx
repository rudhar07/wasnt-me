'use client';

import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { buzz } from '@/lib/haptics';
import { startLowPower } from '@/lib/lowPower';
import { applyMotionPref, syncMotionLibrary, useMotionPref } from '@/lib/motionPref';

/** Buttons that do something that matters get a tiny buzz when pressed. */
const BUZZ_TARGET = '.btn-primary, .btn-danger';

/**
 * App-wide motion settings. "user" turns movement off when the phone asks for reduced motion;
 * the in-app "Fewer animations" setting turns it off regardless.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [pref] = useMotionPref();
  useEffect(() => {
    applyMotionPref(pref);
    syncMotionLibrary(pref);
    // motion resets its flag when the phone setting changes; put our override back on top.
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const resync = () => syncMotionLibrary(pref);
    query?.addEventListener('change', resync);
    return () => query?.removeEventListener('change', resync);
  }, [pref]);
  // A slow phone drops the costliest decoration (see lib/lowPower.ts).
  useEffect(() => startLowPower(), []);
  useEffect(() => {
    // One listener for the whole app, so every primary or danger button gets it for free.
    const onDown = (e: PointerEvent) => {
      const btn = e.target instanceof Element ? e.target.closest(BUZZ_TARGET) : null;
      if (!btn || btn.matches(':disabled, [aria-disabled="true"]')) return;
      buzz(8);
    };
    document.addEventListener('pointerdown', onDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);
  return <MotionConfig reducedMotion={pref === 'fewer' ? 'always' : 'user'}>{children}</MotionConfig>;
}
