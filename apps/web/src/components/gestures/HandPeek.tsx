'use client';

import { categoryOfCard, findCard, gameCase, type CardId, type PlayerView } from '@wasnt-me/engine';
import { CaretUp } from '@/components/icons/Phosphor';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { readStorage, writeStorage } from '@/lib/storage';
import { artFor, CardThumb } from '../evidence/EvidenceArt';
import { TOUR_DONE_KEY } from '../onboarding/FirstRunTour';
import { anyDialogOpen } from '../modal';

/** Up this far (px) and the handle counts as dragged, not tapped. */
const PULL = 18;

/** How many times the handle has pointed itself out; it stops for good once the hand is peeked at. */
const HINT_KEY = 'wm:peek-hint';
const HINT_TIMES = 3;
const HINT_USED = 'used';
const HINT_DELAY_MS = 1500;
const HINT_SHOW_MS = 5000;
/** Once per page load at most, however often the tabs hide and bring back the handle. */
let hintedThisLoad = false;

/**
 * The handle is a small tab that's easy to take for decoration: on a player's first few games
 * (after the first-run tour, never on top of it) it hops up twice with a sticky note saying what
 * it does. Peeking even once ends that for good.
 */
function usePeekHint(active: boolean): [boolean, () => void] {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const seen = readStorage(HINT_KEY);
    if (hintedThisLoad || seen === HINT_USED || Number(seen ?? 0) >= HINT_TIMES || readStorage(TOUR_DONE_KEY) !== '1') return;
    const on = window.setTimeout(() => {
      hintedThisLoad = true;
      writeStorage(HINT_KEY, String(Number(seen ?? 0) + 1));
      setShow(true);
    }, HINT_DELAY_MS);
    const off = window.setTimeout(() => setShow(false), HINT_DELAY_MS + HINT_SHOW_MS);
    return () => {
      window.clearTimeout(on);
      window.clearTimeout(off);
      setShow(false);
    };
  }, [active]);
  const used = useCallback(() => {
    writeStorage(HINT_KEY, HINT_USED);
    setShow(false);
  }, []);
  return [show, used];
}

/**
 * Phones: a grab handle just above the action bar. Drag it up and your cards rise and fan out
 * like a held hand over the dimmed board, staying up while your finger does; slide sideways to
 * lift one higher; let go and they drop back. A tap pins them up until you tap outside (or
 * press Escape). The Hand tab still lists them; this is just a quicker look.
 */
export function HandPeek({ game, bottom, hidden }: { game: PlayerView; bottom: number | null; hidden?: boolean }) {
  const fewer = useFewerAnimations();
  const [mode, setMode] = useState<'closed' | 'held' | 'pinned'>('closed');
  const [lift, setLift] = useState<number | null>(null);
  const press = useRef<{ y: number; moved: boolean } | null>(null);
  // The click that follows a drag's release isn't a tap.
  const dragged = useRef(false);
  const fan = useRef<HTMLDivElement>(null);
  const ids = game.me?.hand ?? [];
  const open = mode !== 'closed';
  const [hint, hinted] = usePeekHint(!!game.me && ids.length > 0 && !hidden && bottom !== null);
  useEffect(() => {
    if (open) hinted();
  }, [open, hinted]);

  const close = () => {
    setMode('closed');
    setLift(null);
  };
  useEffect(() => {
    if (!open) return;
    // A dialog over the cards (the Disprove sheet opening on its own) takes its own Escape: one
    // press shouldn't also drop the hand.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !anyDialogOpen() && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  // A tab switch or the end of the game puts the cards down.
  useEffect(() => {
    if (hidden) close();
  }, [hidden]);

  /** The card under a finger at this x, from the fan's own slots. */
  const liftAt = (x: number) => {
    const el = fan.current;
    if (!el || !ids.length) return;
    const r = el.getBoundingClientRect();
    const i = Math.floor(((x - r.left) / r.width) * ids.length);
    setLift(Math.max(0, Math.min(ids.length - 1, i)));
  };

  if (!game.me || !ids.length || hidden || bottom === null) return null;
  const c = gameCase(game);
  const mid = (ids.length - 1) / 2;
  const step = Math.min(46, 260 / Math.max(1, ids.length - 1));

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="peek"
            // touch-none: a finger sliding across the fan lifts cards; without it the browser
            // takes the slide as a scroll of the page behind (and cancels the pointer).
            className="fixed inset-0 z-40 touch-none overscroll-none lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: fewer ? 0 : 0.15 }}
            onPointerMove={(e) => liftAt(e.clientX)}
            onClick={(e) => {
              // A tap on a card lifts it; anywhere else puts the hand down.
              if (e.target instanceof Element && e.target.closest('[data-peek-card]')) return;
              close();
            }}
          >
            <div aria-hidden className="absolute inset-0 bg-black/55" />
            <div
              ref={fan}
              role="list"
              aria-label="Your hand"
              className="absolute left-1/2 h-48 -translate-x-1/2"
              style={{ bottom: bottom + 12, width: step * (ids.length - 1) + 104 }}
            >
              {ids.map((id: CardId, i) => {
                const card = findCard(c, id);
                const cat = c.categories.find((k) => k.id === categoryOfCard(c, id));
                const off = i - mid;
                const up = lift === i;
                return (
                  <motion.div
                    key={id}
                    role="listitem"
                    data-peek-card
                    onClick={() => setLift(i)}
                    className="polaroid absolute bottom-0 left-0 flex h-36 w-[104px] origin-bottom flex-col items-center justify-between rounded-sm bg-paper text-paper-ink p-2 pb-3 text-center shadow-[0_8px_18px_rgba(0,0,0,0.35)]"
                    style={{ zIndex: up ? 50 : i }}
                    initial={fewer ? false : { y: 160, x: mid * step, rotate: 0, opacity: 0 }}
                    animate={{
                      x: i * step,
                      y: Math.abs(off) * Math.abs(off) * 3 - (up ? 44 : 0),
                      rotate: off * 7,
                      scale: up ? 1.1 : 1,
                      opacity: 1,
                    }}
                    exit={fewer ? { opacity: 0 } : { y: 180, rotate: 0, opacity: 0, transition: { duration: 0.16 } }}
                    transition={fewer ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 30, delay: up || lift !== null ? 0 : Math.abs(off) * 0.02 }}
                  >
                    {card ? <CardThumb card={card} kind={artFor(cat?.id)} className="aspect-square w-full" /> : null}
                    <span className="font-mono text-[12px] leading-tight tracking-[-0.02em] uppercase">{card?.short ?? id}</span>
                    <span className="font-mono text-[10px] tracking-wider text-muted uppercase">{cat?.label}</span>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The grab handle: a paper tab poking up from behind the action bar. The tab you see is
          short so it hides little of the board; the button reaches a full finger's height by
          running on down over the bar's empty top edge. Not on a sideways phone: there the
          board is a strip barely taller than the tab, and the Hand tab is right above it. */}
      <button
        type="button"
        aria-label="Peek at your hand"
        aria-expanded={open}
        // While the hand covers the board, the board's number keys mustn't pick cards behind it.
        data-owns-keys
        className="press fixed left-1/2 z-[31] flex h-11 w-28 -translate-x-1/2 touch-none justify-center select-none lg:hidden short:hidden"
        style={{ bottom: bottom - 18 }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragged.current = false;
          press.current = { y: e.clientY, moved: false };
        }}
        onPointerMove={(e) => {
          const p = press.current;
          if (!p) return;
          if (!p.moved && p.y - e.clientY > PULL) {
            p.moved = true;
            setMode('held');
          }
          if (p.moved) liftAt(e.clientX);
        }}
        onPointerUp={() => {
          const p = press.current;
          press.current = null;
          // Dragged up: the hand was only held while the finger was down.
          if (p?.moved) {
            dragged.current = true;
            close();
          }
        }}
        onPointerCancel={() => {
          if (press.current?.moved) close();
          press.current = null;
        }}
        onClick={() => {
          if (dragged.current) {
            dragged.current = false;
            return;
          }
          if (open) close();
          else setMode('pinned');
        }}
      >
        {/* Hops up twice while the hint is showing: it can be pulled. */}
        <motion.span
          className="flex h-7 w-full items-start justify-center gap-1 rounded-t-lg bg-paper pt-1.5 font-mono text-[10px] tracking-widest text-[#4A3D2C] uppercase shadow-[0_-3px_8px_rgba(0,0,0,0.18)]"
          initial={false}
          animate={hint && !fewer && !open ? { y: [0, -9, 0, -5, 0, -9, 0, -5, 0] } : { y: 0 }}
          transition={hint && !fewer ? { duration: 1.6, ease: 'easeOut', delay: 0.2 } : { duration: 0.15 }}
        >
          <CaretUp aria-hidden weight="bold" className="size-3" />
          Hand
          <CaretUp aria-hidden weight="bold" className="size-3" />
        </motion.span>
      </button>
      <AnimatePresence>
        {hint && !open && (
          <motion.p
            key="peek-hint"
            aria-hidden
            className="pointer-events-none fixed left-1/2 z-[31] -translate-x-1/2 bg-sticky px-2 py-1 font-hand text-base leading-tight whitespace-nowrap text-ink shadow-[0_2px_3px_rgb(28_26_23/0.25)] lg:hidden short:hidden"
            // Just above the tab (whose top is 26px over the bar).
            style={{ bottom: bottom + 34 }}
            initial={fewer ? { opacity: 0, rotate: -2 } : { opacity: 0, y: 10, rotate: -8 }}
            animate={{ opacity: 1, y: 0, rotate: -2 }}
            exit={{ opacity: 0 }}
            transition={fewer ? { duration: 0.15 } : { type: 'spring', stiffness: 420, damping: 18 }}
          >
            Pull up to peek at your hand
          </motion.p>
        )}
      </AnimatePresence>
    </>
  );
}
