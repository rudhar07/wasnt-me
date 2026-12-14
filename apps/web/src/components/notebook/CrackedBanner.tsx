'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Burst, Sparkles } from '../moments/Burst';
import { focusActionArea } from '../ui';
import { Shimmer } from '../urgency/Shimmer';
import { Ink, type InkName } from '../icons/Ink';

/** Party bits thrown up from the banner: ink icon, how far sideways (px), how high (px), spin. */
const BITS: [InkName, number, number, number][] = [
  ['sparkle', -110, -46, -200],
  ['star', -70, -64, 160],
  ['search', -28, -72, -120],
  ['sparkle', 26, -70, 140],
  ['star', 72, -60, -180],
  ['sparkle', 112, -44, 220],
];

/** A handful of ink confetti that leap up and out of the banner and tumble down. */
function Confetti() {
  const fewer = useFewerAnimations();
  if (fewer) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {BITS.map(([e, x, y, spin], i) => (
        <motion.span
          key={i}
          className="absolute leading-none text-warn"
          initial={{ x: 0, y: 0, scale: 0, opacity: 0, rotate: 0 }}
          animate={{ x: [0, x * 0.8, x], y: [0, y, y + 70], scale: [0, 1.3, 0.8], opacity: [1, 1, 0], rotate: spin }}
          transition={{ duration: 1.1, times: [0, 0.4, 1], ease: 'easeOut', delay: 0.12 + i * 0.03 }}
        >
          <Ink name={e} size={18} weight={e === 'search' ? 'bold' : 'fill'} />
        </motion.span>
      ))}
    </span>
  );
}

/** How long the banner stays before slipping away on its own (ms). */
const LINGER = 4500;

/**
 * "Looks cracked, accuse?" — bounces in over the notebook's header the moment every category is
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
            // Pressing it only closes the banner, so the name leads with that. "Looks": the notes
            // say one card each, but a wrong mark of the player's own can get them there too.
            aria-label="Dismiss: looks cracked, accuse?"
            onClick={close}
            onFocus={(e) => {
              if (e.relatedTarget instanceof HTMLElement) before.current = e.relatedTarget;
              setFocused(true);
            }}
            onBlur={() => setFocused(false)}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            className="pointer-events-auto relative flex -rotate-2 items-center gap-2 rounded-sm border-[3px] border-ok bg-panel px-3 py-2 font-mono text-sm font-black tracking-wider text-ok uppercase min-[400px]:px-4 min-[400px]:text-base shadow-lg shadow-ink/20"
            // Drops in from above, way too big and tilted, and boings into place.
            initial={{ y: -60, scale: 0.3, rotate: -12, opacity: 0 }}
            animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
            exit={{ y: -16, scale: 0.85, opacity: 0, transition: { duration: 0.2 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 9, opacity: { duration: 0.15 } }}
          >
            <Burst color="var(--color-ok)" delay={0.1} />
            <Sparkles color="var(--color-ok)" reach={130} delay={0.08} />
            <Sparkles color="var(--color-warn)" reach={95} delay={0.22} />
            <Confetti />
            {/* A bright sweep across the face once it has landed. */}
            <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
              <Shimmer delay={0.45} duration={0.7} />
            </span>
            <motion.span
              aria-hidden
              className="inline-block origin-bottom"
              initial={{ rotate: 0, scale: 1 }}
              animate={{ rotate: [0, -25, 20, -15, 10, 0], scale: [1, 1.5, 1.3, 1.4, 1.2, 1] }}
              transition={{ duration: 0.9, delay: 0.25, repeat: 2, repeatDelay: 0.6, ease: 'easeInOut' }}
            >
              <Ink name="search" size={20} weight="bold" />
            </motion.span>
            Looks cracked, accuse?
            <span aria-hidden className="ml-1 text-xs font-normal text-muted">
              ✕
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
