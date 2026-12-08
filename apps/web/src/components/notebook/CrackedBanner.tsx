'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Sparkles } from '../moments/Burst';
import { focusActionArea } from '../ui';

/** How long the banner stays before slipping away on its own (ms). */
const LINGER = 4500;

/**
 * "You've cracked it" — bounces in over the notebook's header the moment every category is
 * down to one card. Once per game (per notebook mount): it never fires for a notebook that
 * opens already solved, and won't nag again after it's been shown. It floats over the
 * header, never the table, so no cell moves; tap it (or wait) to dismiss. It waits while it
 * has focus or the pointer is on it, and hands focus back when it goes.
 */
export function CrackedBanner({ solved, gameId }: { solved: boolean; gameId: string }) {
  const [was, setWas] = useState(solved);
  const [shownFor, setShownFor] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  // Whatever had focus before the banner took it, to give it back on the way out.
  const before = useRef<HTMLElement | null>(null);
  if (solved !== was) {
    setWas(solved);
    if (solved && shownFor !== gameId) {
      setShownFor(gameId);
      setOpen(true);
    }
  }

  const close = () => {
    if (button.current && button.current === document.activeElement) {
      const back = before.current;
      if (back?.isConnected) back.focus({ preventScroll: true });
      else focusActionArea();
    }
    before.current = null;
    setFocused(false);
    setHovered(false);
    setOpen(false);
  };

  // Un-solved (a mark taken back)? Then it isn't cracked any more: go straight away.
  useEffect(() => {
    if (open && !solved) close();
  }, [open, solved]);

  const held = focused || hovered;
  useEffect(() => {
    if (!open || held) return;
    const t = setTimeout(close, LINGER);
    return () => clearTimeout(t);
  }, [open, held]);

  return (
    // Visual only: the board's suspect meter already announces the solve to screen readers,
    // so this isn't a live region too (that would say it twice).
    <div className="pointer-events-none absolute inset-x-2 top-2 z-30 flex justify-center">
      <AnimatePresence>
        {open && (
          <motion.button
            ref={button}
            type="button"
            title="Dismiss"
            // Pressing it only closes the banner, so the name leads with that.
            aria-label="Dismiss: you’ve cracked it, accuse!"
            onClick={close}
            onFocus={(e) => {
              if (e.relatedTarget instanceof HTMLElement) before.current = e.relatedTarget;
              setFocused(true);
            }}
            onBlur={() => setFocused(false)}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            className="pointer-events-auto relative flex items-center gap-2 rounded-xl border-2 border-ok bg-panel-2 px-3 py-2 text-sm font-bold text-ok shadow-lg shadow-ok/20"
            initial={{ y: -24, scale: 0.7, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -12, scale: 0.9, opacity: 0, transition: { duration: 0.18 } }}
            transition={{ type: 'spring', stiffness: 560, damping: 15 }}
          >
            <Sparkles color="var(--color-ok)" reach={70} delay={0.08} />
            <span aria-hidden>🎉</span>
            You’ve cracked it, accuse!
            <span aria-hidden className="ml-1 text-xs font-normal text-muted">
              ✕
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
