'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';

const SHOW_MS = 1600;

type Flash = { n: number; before: unknown };

/**
 * One change to the watched value: it starts the flash (or starts it again). A value going
 * straight back to what it was before the change being shown clears it instead: for the host,
 * a change that flipped back as "didn't save" and then came back once the server's late "it did
 * go through" arrived; for a guest, a change the host undid at once. Either way nothing's
 * different from before, and the note mustn't stay up saying it is.
 */
export function flashStep(cur: Flash, was: unknown, value: unknown): Flash {
  if (cur.n > 0 && Object.is(value, cur.before)) return { n: 0, before: undefined };
  return { n: cur.n + 1, before: was };
}

/**
 * Counts changes to `value` after the first render, and clears back to 0 a moment later,
 * so a row can light up when someone else changes it. A change made while not `enabled` (your
 * own tap, or a change of yours the server confirms late) clears a flash still showing: after
 * "didn't save", a late confirmation puts the value back, and the note must not stay up on it.
 */
export function useChangeFlash(value: unknown, enabled: boolean): number {
  const [flash, setFlash] = useState<Flash>({ n: 0, before: undefined });
  const prev = useRef(value);
  useEffect(() => {
    if (Object.is(prev.current, value)) return;
    const was = prev.current;
    prev.current = value;
    setFlash((cur) => (enabled ? flashStep(cur, was, value) : { n: 0, before: undefined }));
  }, [value, enabled]);
  useEffect(() => {
    if (!flash.n) return;
    const t = window.setTimeout(() => setFlash({ n: 0, before: undefined }), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [flash.n]);
  return flash.n;
}

/**
 * Goes inside a `relative isolate` row: a highlighter swipe behind it plus a scribbled note
 * ("host changed this" by default). Never catches clicks. With fewer animations the highlight and
 * the note are simply there for the moment and then gone: no swipe, no fade, no tilt.
 */
export function ChangeFlash({ n, note = 'host changed this' }: { n: number; note?: string }) {
  const fewer = useFewerAnimations();
  if (fewer) {
    return n > 0 ? (
      <>
        <span aria-hidden className="pointer-events-none absolute -inset-x-2 inset-y-0 -z-10 bg-sticky/15" />
        <span className="pointer-events-none absolute -top-3 right-0 z-10 font-hand text-base leading-none text-pen" style={{ rotate: '-3deg' }}>
          {note}
        </span>
      </>
    ) : null;
  }
  return (
    <>
      {n > 0 && (
        <motion.span
          key={n}
          aria-hidden
          className="pointer-events-none absolute -inset-x-2 inset-y-0 -z-10 origin-left bg-sticky/15"
          initial={{ scaleX: 0, opacity: 1 }}
          animate={{ scaleX: 1, opacity: [1, 1, 1, 0] }}
          transition={{ scaleX: { duration: 0.25, ease: 'easeOut' }, opacity: { duration: SHOW_MS / 1000, times: [0, 0.1, 0.7, 1] } }}
        />
      )}
      <AnimatePresence>
        {n > 0 && (
          <motion.span
            key="tag"
            className="pointer-events-none absolute -top-3 right-0 z-10 font-hand text-base leading-none text-pen"
            initial={{ opacity: 0, rotate: -6 }}
            animate={{ opacity: 1, rotate: -3 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {note}
          </motion.span>
        )}
      </AnimatePresence>
    </>
  );
}
