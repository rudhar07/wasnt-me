'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { readStorage, writeStorage } from '@/lib/storage';
import { Alibi, type AlibiMood } from '../Mascot';
import { focusActionArea } from '../ui';
import { setTourOpen } from './tourState';

/** Set once the tour has been finished or skipped: it never shows again in this browser. */
export const TOUR_DONE_KEY = 'wm:tour-done';
/** Let the deal and the first paint settle before Alibi starts talking. */
const START_DELAY_MS = 900;
/** Space around the highlighted thing. */
const PAD = 6;
/** Gap between the highlight and the coach card. */
const GAP = 12;

/** The game's phone sections a step can open (Game's tabs, less the log). */
export type TourTab = 'board' | 'notebook' | 'hand';

interface Step {
  /** The phone section it shows: opened for it, or step 1 could ring an empty Log tab. */
  tab: TourTab;
  /** Where to point, best first: the first one on screen wins (desktop panels, then phone tabs). */
  find: () => Element | null;
  title: string;
  /** What Alibi says; `mine` when it's my turn right now (untimed), so he can say so. */
  text: (mine: boolean) => string;
  mood: AlibiMood;
}

/** The first of these that is actually laid out (phone tabs hide the panels that aren't open). */
function firstVisible(selectors: string[]): Element | null {
  for (const sel of selectors) {
    for (const el of Array.from(document.querySelectorAll(sel))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
}

/** A phone tab button, matched by its label (the icons in front of it may change). */
function phoneTab(label: string): Element | null {
  const buttons = Array.from(document.querySelectorAll('nav[aria-label="Game sections"] button'));
  return buttons.find((b) => b.textContent?.includes(label) && b.getBoundingClientRect().width > 0) ?? null;
}

const STEPS: Step[] = [
  {
    tab: 'board',
    find: () => firstVisible(['[data-testid="board"]']) ?? phoneTab('Board'),
    title: 'The board',
    text: (mine) =>
      mine
        ? 'Every card that could be the answer, a row for each question. It’s your turn: tap one in every row to make a theory.'
        : 'Every card that could be the answer, a row for each question. Tap one in every row to make a theory.',
    mood: 'smug',
  },
  {
    tab: 'notebook',
    find: () => firstVisible(['[data-testid="notebook"]']) ?? phoneTab('Notebook'),
    title: 'Your notebook',
    text: () => 'Mark what you learn here. Cross things off until one card per row is left.',
    mood: 'shrug',
  },
  {
    tab: 'hand',
    find: () => {
      const hand = firstVisible(['[data-testid="my-hand"]']);
      return hand?.closest('section') ?? hand ?? phoneTab('Hand');
    },
    title: 'Your hand',
    text: () => 'Cards you hold. If you hold a card, it’s not the answer. Wasn’t me!',
    mood: 'triumph',
  },
  {
    // The phone's bar (note and buttons together); on wide screens the bar itself (just a note
    // while it's someone else's turn). The board behind it on a phone, where the turn plays out.
    tab: 'board',
    find: () => firstVisible(['[data-phone-action-bar]', '[data-testid="action-bar"]', '[data-testid="action-note"]']),
    title: 'Your move',
    text: (mine) =>
      mine
        ? 'Your move now! Pick a card in each row, then Make theory. Accuse only when you’re sure.'
        : 'On your turn, make a theory, or accuse when you’re sure. The note here says what’s up.',
    mood: 'smug',
  },
];

type Box = { top: number; left: number; width: number; height: number };

/**
 * The step's target as a box on screen, clipped to the window (the board can be taller than a
 * phone) and to every scrolling panel it sits in: on a laptop the hand runs on below the left
 * column's fold, and ringing all of it lit up the log strip laid over the bottom of that column.
 */
function measure(el: Element | null): Box | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  let vTop = 0;
  let vLeft = 0;
  let vBottom = window.innerHeight;
  let vRight = window.innerWidth;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
    const c = p.getBoundingClientRect();
    vTop = Math.max(vTop, c.top);
    vLeft = Math.max(vLeft, c.left);
    vBottom = Math.min(vBottom, c.bottom);
    vRight = Math.min(vRight, c.right);
  }
  const top = Math.max(vTop + 4, r.top - PAD);
  const left = Math.max(vLeft + 4, r.left - PAD);
  const bottom = Math.min(vBottom - 4, r.bottom + PAD);
  const right = Math.min(vRight - 4, r.right + PAD);
  if (bottom <= top || right <= left) return null;
  return { top, left, width: right - left, height: bottom - top };
}

/** Whether this browser looks automated (Playwright, WebDriver): then the tour never shows. */
function automated(): boolean {
  try {
    return !!navigator.webdriver;
  } catch {
    return false;
  }
}

/**
 * A short, skippable first-game tour: Alibi points at the board, the notebook, your hand and the
 * action bar in turn. Shown once per browser. It waits while anything else needs the player (a
 * disprove request, the Your turn splash, a dialog) and steps aside if one turns up mid-tour.
 */
export function FirstRunTour({
  game,
  held,
  onTab,
}: {
  game: PlayerView;
  held: boolean;
  /** Phones: open this section of the game (only one shows at a time there). */
  onTab?: (tab: TourTab) => void;
}) {
  const [step, setStep] = useState<number | null>(null);
  const [done, setDone] = useState(true);
  useEffect(() => {
    setDone(automated() || readStorage(TOUR_DONE_KEY) === '1');
  }, []);

  const playing = !!game.me && game.phase !== 'GAME_OVER';
  // It runs at the start of the first game, my own timed turn included: waiting for a calm
  // moment left whoever went first with no tour at all, and with bots playing fast it turned up
  // turns later, then hid again each time my turn came round. Skip is always one tap away, and
  // the card says when my clock is running.
  const myClock = !!game.me && game.turn.playerId === game.me.id && game.turn.deadline !== null && (game.phase === 'TURN' || game.phase === 'POST_THEORY');
  // Asked to show a card: even with the disprove sheet put away, its clock is running.
  const asked = !!game.me && game.phase === 'AWAITING_DISPROVE' && game.pending?.disprover === game.me.id;
  const busy = held || asked;
  const myTurnNow = !!game.me && game.turn.playerId === game.me.id && (game.phase === 'TURN' || game.phase === 'POST_THEORY');
  // Start on the first calm moment, once.
  useEffect(() => {
    if (done || step !== null || !playing || busy) return;
    const t = window.setTimeout(() => {
      if (!document.querySelector('[role="dialog"][aria-modal="true"]')) setStep(0);
    }, START_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [done, step, playing, busy]);

  const finish = useCallback(() => {
    writeStorage(TOUR_DONE_KEY, '1');
    setDone(true);
    setStep(null);
  }, []);

  // The game ended mid-tour: the report takes over, and the tour counts as seen.
  useEffect(() => {
    if (step !== null && !playing) finish();
  }, [step, playing, finish]);

  if (done || step === null || !playing) return null;
  // Something needs the player: hide (keeping the step) and come back once it's dealt with.
  if (busy) return null;
  return <TourLayer step={step} mine={myTurnNow} clock={myClock} onStep={setStep} onClose={finish} onTab={onTab} />;
}

function TourLayer({
  step,
  mine,
  clock,
  onStep,
  onClose,
  onTab,
}: {
  step: number;
  mine: boolean;
  /** My turn's clock is running while the tour talks. */
  clock: boolean;
  onStep: (n: number) => void;
  onClose: () => void;
  onTab?: (tab: TourTab) => void;
}) {
  const fewer = useFewerAnimations();
  const id = useId();
  const s = STEPS[step]!;
  const last = step === STEPS.length - 1;
  const layerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [, setViewport] = useState('');
  const [cardH, setCardH] = useState(180);

  // Phones: open the step's section first (on the Log tab, step 1 rang the Board tab's button
  // over an empty panel). The newest onTab is read from a ref, so a re-render doesn't re-run it.
  const onTabRef = useRef(onTab);
  onTabRef.current = onTab;
  useLayoutEffect(() => {
    onTabRef.current?.(s.tab);
  }, [s]);

  // Bring the target into view, then follow it (tabs, scrolling, resizing, the log growing).
  useEffect(() => {
    // A frame later: the section just opened above is laid out by then.
    const raf = window.requestAnimationFrame(() => {
      update();
      const el = s.find();
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight - 80) el.scrollIntoView({ block: 'nearest', behavior: fewer ? 'auto' : 'smooth' });
    });
    const update = () => {
      // The card is placed against the window: a resize that leaves the target's box alone
      // (a laptop window made narrower round a centred board) still has to move it.
      setViewport((v) => (v === `${window.innerWidth}x${window.innerHeight}` ? v : `${window.innerWidth}x${window.innerHeight}`));
      const next = measure(s.find());
      setBox((b) =>
        b && next && b.top === next.top && b.left === next.left && b.width === next.width && b.height === next.height ? b : next,
      );
    };
    update();
    const t = window.setInterval(update, 250);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(t);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [s, fewer]);

  useLayoutEffect(() => {
    const h = cardRef.current?.offsetHeight;
    if (h && h !== cardH) setCardH(h);
  });

  useEffect(() => {
    setTourOpen(true);
    return () => setTourOpen(false);
  }, []);
  // A hat tip to say hello on the first step.
  const [greet, setGreet] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setGreet(false), 1300);
    return () => window.clearTimeout(t);
  }, []);

  // Focus stays inside the tour; it goes back to where it was (or the action bar) afterwards.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
      else focusActionArea();
    };
  }, []);
  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
  }, [step]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowRight' && !last) onStep(step + 1);
    else if (e.key === 'ArrowLeft' && step > 0) onStep(step - 1);
    else if (e.key === 'Tab') {
      const focusable = Array.from(layerRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []);
      if (!focusable.length) return;
      const i = focusable.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? focusable.length - 1 : i - 1) : i === focusable.length - 1 ? 0 : i + 1;
      e.preventDefault();
      focusable[next]!.focus();
    }
  };

  // The card goes below the highlight if it fits, else above it, else at the bottom of the screen.
  const vw = typeof window === 'undefined' ? 400 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;
  const cardW = Math.min(360, vw - 24);
  let cardTop: number;
  let cardLeft = (vw - cardW) / 2;
  let hole = box;
  if (box) {
    // A target taller than the room left (the board on a phone runs past the bottom of the
    // screen): ring just its top part and put the card under that, rather than lighting up the
    // whole screen and laying the card over the middle of it.
    const room = vh - 8 - cardH - GAP - box.top;
    if (box.height > room && box.top - GAP - cardH < 8 && room >= 96) hole = { ...box, height: room };
    const below = hole!.top + hole!.height + GAP;
    const above = box.top - GAP - cardH;
    if (below + cardH <= vh - 8) cardTop = below;
    else if (above >= 8) cardTop = above;
    else cardTop = vh - cardH - 12;
    cardLeft = Math.min(Math.max(12, box.left + box.width / 2 - cardW / 2), vw - cardW - 12);
  } else {
    cardTop = (vh - cardH) / 2;
  }
  // Where his eyes point: from his spot on the card towards the middle of the highlight.
  let gaze: { x: number; y: number } | null = null;
  if (hole) {
    const dx = hole.left + hole.width / 2 - (cardLeft + 42);
    const dy = hole.top + hole.height / 2 - (cardTop + 44);
    const d = Math.hypot(dx, dy) || 1;
    gaze = { x: (dx / d) * 2.8, y: (dy / d) * 2.4 };
  }
  const slide = fewer ? { duration: 0 } : { type: 'spring' as const, stiffness: 380, damping: 32 };

  return (
    <div
      ref={layerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-[45]"
      data-testid="first-run-tour"
    >
      {/* The dim with a hole cut round the thing Alibi is pointing at. Swallows taps below. */}
      {hole ? (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute rounded-lg ring-2 ring-accent-text shadow-[0_0_0_200vmax_rgb(8_6_4/0.72)]"
          initial={false}
          animate={hole}
          transition={slide}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgb(8_6_4/0.72)]" />
      )}
      <div aria-hidden className="absolute inset-0" />

      <motion.div
        ref={cardRef}
        className="absolute flex flex-col gap-2 rounded-md border-2 border-manila bg-panel p-3 text-ink shadow-[0_18px_40px_-10px_rgb(0_0_0/0.7)]"
        style={{ width: cardW }}
        initial={false}
        animate={{ top: cardTop, left: cardLeft }}
        transition={slide}
      >
        {/* Live: focus stays on Next from step to step, so nothing else would read the new step out. */}
        <div className="flex items-end gap-2" aria-live="polite">
          {/* He hops as each step comes up and keeps his eyes on what he's showing you. */}
          <motion.span
            key={step}
            className="block shrink-0 origin-bottom"
            animate={fewer ? undefined : { y: [0, 3, -12, 0], scaleY: [1, 0.9, 1.06, 1] }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <Alibi size={60} mood={s.mood} title={null} animated lookAt={gaze} tipHat={greet && step === 0 && !fewer} />
          </motion.span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={fewer ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: fewer ? 0.12 : 0.25, ease: 'easeOut' }}
              className="paper-slip relative mb-2 min-w-0 flex-1 origin-bottom-left -rotate-1 rounded-[1rem_1rem_1rem_0.3rem] border-2 border-paper-ink/80 px-3 py-2"
            >
              <p id={`${id}-title`} className="font-mono text-[11px] tracking-widest text-muted uppercase">
                {s.title} · {step + 1} of {STEPS.length}
              </p>
              <p id={`${id}-text`} className="mt-0.5 font-ui text-base leading-snug text-paper-ink">
                {s.text(mine)}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
        {clock && (
          <p className="font-hand text-base leading-tight text-pen" data-testid="tour-clock-note">
            Your turn clock is running: skip the tour any time.
          </p>
        )}
        <div className="flex items-center gap-2">
          <button type="button" className="btn-ghost min-h-11 px-3 text-sm" onClick={onClose}>
            Skip tour
          </button>
          <span className="flex-1" />
          {step > 0 && (
            <button type="button" className="btn-ghost min-h-11 px-3 text-sm" onClick={() => onStep(step - 1)}>
              Back
            </button>
          )}
          <button ref={nextRef} type="button" className="btn-primary min-h-11 px-4 text-sm" onClick={() => (last ? onClose() : onStep(step + 1))}>
            {last ? 'Got it' : 'Next'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
