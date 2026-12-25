'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion, useAnimate, type DOMKeyframesDefinition } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { useBottomBarHeight } from '../useBottomBarHeight';
import { Alibi } from '../Mascot';
import { useTourOpen } from '../onboarding/tourState';
import { controlCoverage, coversControl, onScreen } from './clearance';
import { useCompanion, type Bubble, type CompanionMove } from './useCompanion';

const SIZE = 64;

const REST = { x: 0, y: 0, scale: 1, scaleX: 1, scaleY: 1, rotate: 0 };

/** Big, bouncy one-off moves with squash and stretch. Transforms pivot on Alibi's feet. */
const MOVES: Record<CompanionMove, { keyframes: DOMKeyframesDefinition; duration: number }> = {
  jump: {
    keyframes: { y: [0, 6, -42, 0, 0], scaleY: [1, 0.78, 1.18, 0.82, 1], scaleX: [1, 1.18, 0.88, 1.16, 1] },
    duration: 0.75,
  },
  spin: {
    keyframes: { y: [0, 6, -56, -56, 0, 0], rotate: [0, 0, 180, 360, 360, 360], scaleY: [1, 0.78, 1.15, 1, 0.82, 1], scaleX: [1, 1.18, 0.9, 1, 1.16, 1] },
    duration: 1,
  },
  slump: {
    keyframes: { y: [0, 8, 6, 6, 0], scaleY: [1, 0.72, 0.8, 0.8, 1], scaleX: [1, 1.22, 1.14, 1.14, 1], rotate: [0, -6, -4, -4, 0] },
    duration: 1.8,
  },
  gasp: {
    keyframes: { y: [0, -18, 0, 0, 0, 0], scale: [1, 1.22, 1, 1, 1, 1], x: [0, 0, -5, 5, -3, 0] },
    duration: 0.8,
  },
  hop: { keyframes: { y: [0, 3, -18, 0, 0], scaleY: [1, 0.88, 1.08, 0.92, 1] }, duration: 0.55 },
  squash: {
    keyframes: { y: [0, 0, -34, 0, 0], scaleY: [1, 0.68, 1.24, 0.86, 1], scaleX: [1, 1.26, 0.86, 1.1, 1] },
    duration: 0.65,
  },
  // A quick hop with a lean into it, landing as the fist comes down (the arm pumps in the drawing).
  pump: {
    keyframes: { y: [0, 5, -26, 0, -6, 0], scaleY: [1, 0.82, 1.12, 0.88, 1.03, 1], scaleX: [1, 1.14, 0.92, 1.1, 0.98, 1], rotate: [0, 0, -6, 2, -2, 0] },
    duration: 0.8,
  },
  // Someone else's mistake: a small shrink and a shudder.
  wince: {
    keyframes: { y: [0, 3, 3, 0], scaleY: [1, 0.9, 0.92, 1], scaleX: [1, 1.06, 1.05, 1], x: [0, -2, 2, 0], rotate: [0, -3, 2, 0] },
    duration: 0.55,
  },
};
/** Space kept between Alibi and the top of the phone action bar. */
const GAP = 10;
/** Ducked out of the way, this much of his hat still shows over the bar's edge. */
const PEEK = 14;
/** How often (ms) a scroll checks again whether he's in the way. */
const SCROLL_GAP = 120;

/**
 * Alibi, always on the game screen: a little companion floating bottom-right on phones (just
 * above the action bar) and, on wide screens, in the strip Game keeps free at the right end of
 * the log row (left of the notebook, var(--nb-w) wide), where he covers no card, line or button.
 * Whenever a card or button scrolls in under his spot (a phone board runs right past him) he
 * ducks behind the bar, only his hat peeking, and lets taps through; he pops back up to speak
 * (still letting taps through) and stands again once the spot is free.
 */
export function Companion({
  game,
  clockOffset,
  notesSolved,
  hush = false,
  away: sheetUp = false,
  accusing = false,
  notesOut,
}: {
  game: PlayerView;
  clockOffset: number;
  notesSolved: boolean;
  /** Something bigger has the stage (the Your turn splash, a table moment): no speech bubble. */
  hush?: boolean;
  /** The feedback sheet (with its own Alibi) covers his spot: step out of sight until it's gone. */
  away?: boolean;
  /** The Accuse dialog is open: he climbs onto its top edge and sweats it out with you. */
  accusing?: boolean;
  /** The cards my notes cross out (a card shown to me that nearly cracks a row gets a fist-pump). */
  notesOut?: ReadonlySet<string>;
}) {
  // The first-game tour has its own Alibi doing the talking: this one steps out of sight meanwhile.
  // So he does while I sit out a PIP: the action bar's PIP note has its own caught little Alibi,
  // and two of him at once (one hanging his head, one bouncing) read as a glitch.
  const onPip = (game.players.find((p) => p.id === game.me?.id)?.pipTurns ?? 0) > 0;
  const away = useTourOpen() || sheetUp || onPip;
  const barHeight = useBottomBarHeight();
  const { mood, bubble, move, hurry, sweating, lookAt, tipHat, tapFoot, peer, poke } = useCompanion(game, clockOffset, notesSolved, accusing, hush || away, notesOut);
  const perch = useDialogPerch(accusing);
  const still = useFewerAnimations();
  const rootRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const clear = useClearSpot(rootRef, !accusing && !away && game.phase !== 'GAME_OVER');
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  useEffect(() => {
    if (!scope.current) return;
    // Fewer animations switched on mid-move: stand straight again at once.
    if (still) {
      animate(scope.current, REST, { duration: 0 });
      return;
    }
    if (!move) return;
    const { keyframes, duration } = MOVES[move.kind];
    const run = animate(scope.current, keyframes, { duration, ease: 'easeOut' });
    return () => run.stop();
  }, [move, still, animate, scope]);
  if (game.phase === 'GAME_OVER') return null;
  // Accusing: sit on the dialog's top edge, above its backdrop (and out of the way of taps).
  const perched = accusing && perch !== null;
  // No room for a bubble above him (or it would cover the dialog's corner): keep it in.
  const bubbleRoom = !perched || (!perch.side && perch.top > 72);
  // A phone's notebook tab is all small cells (Answer? runs down his side of it): he ducks and
  // keeps his remarks in there, whatever happens, rather than popping a bubble over the grid.
  const aside = !perched && clear.notebook;
  const speaking = !!bubble && !hush && !away && bubbleRoom && !aside;
  // Something tappable under his spot: duck (unless he has something to say, or has keyboard
  // focus) and let every tap through to it either way.
  const blocked = !perched && (clear.blocked || aside);
  const ducked = blocked && !speaking && !focused;

  return (
    <div
      ref={rootRef}
      data-companion
      // Until the bar is measured (and on wide screens) the classes place it: ~150px bar on phones.
      // A sideways phone has no spare height: he would sit on top of the board's cards, so he sits out.
      // A short laptop window folds the log to a one-line strip: 20px up he stood on the bottom of
      // the board's action bar, over Accuse, and every bubble had to go over the bar's buttons.
      className={
        perched
          ? 'pointer-events-none fixed z-[60]'
          : `pointer-events-none fixed right-3 bottom-[calc(10rem+env(safe-area-inset-bottom))] z-30 lg:right-[calc(var(--nb-w)+30px)] lg:bottom-5 lg:[@media(max-height:900px)]:bottom-1 short:hidden ${away ? 'invisible' : ''}`
      }
      style={perched ? { top: perch.top, left: perch.left } : barHeight !== null ? { bottom: barHeight + GAP } : undefined}
    >
      {/* Always in the page, so screen readers hear each new line as it pops in. */}
      {/* Ambient chatter: kept out of screen readers, which already get the game's own status lines. */}
      <div aria-hidden className="absolute inset-0">
        <AnimatePresence>{speaking && <SpeechBubble key={bubble!.id} bubble={bubble!} still={still} />}</AnimatePresence>
      </div>
      <motion.div
        initial={false}
        animate={{ y: ducked ? clear.drop : 0 }}
        transition={still ? { duration: 0 } : ducked ? { duration: 0.22, ease: 'easeIn' } : { type: 'spring', stiffness: 520, damping: 26 }}
      >
      <button
        type="button"
        aria-label="Alibi"
        onClick={poke}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        tabIndex={perched ? -1 : undefined}
        className={`block touch-manipulation rounded-full ${perched || blocked ? '' : 'pointer-events-auto'}`}
      >
        <span ref={scope} className="block origin-bottom">
          {/* Clock nearly out: a nervous tremble, a few shakes and then still (he's a button: no endless shaking under a finger). */}
          <motion.span
            className="relative block"
            animate={hurry && !still ? { x: [0, -3, 3, -3, 3, 0], rotate: [0, -5, 5, -4, 4, 0] } : { x: 0, rotate: 0 }}
            transition={hurry && !still ? { duration: 0.45, repeat: 3, ease: 'linear' } : { duration: 0.2 }}
          >
            {/* Idle life: a slow bob with breathing inside it. */}
            <span className={`block ${still ? '' : 'alibi-bob'}`}>
              <span className={`block ${still ? '' : 'alibi-breathe'}`}>
                <Alibi size={SIZE} mood={mood} animated lookAt={lookAt} tipHat={tipHat} tapFoot={tapFoot && !still} peer={peer} title={null} />
              </span>
            </span>
            {sweating && !still && <SweatDrops key={`${hurry}`} />}
          </motion.span>
        </span>
      </button>
      </motion.div>
    </div>
  );
}

/**
 * Where Alibi sits on the open dialog: on the middle of its top edge, feet just over the
 * paper. Followed while it animates in and as the window resizes; null when there's no dialog
 * or no room above it (a phone sheet filling the screen).
 */
type Perch = { top: number; left: number; side: boolean };

function useDialogPerch(active: boolean): Perch | null {
  const [perch, setPerch] = useState<Perch | null>(null);
  useEffect(() => {
    if (!active) {
      setPerch(null);
      return;
    }
    const measure = () => {
      const panel = document.querySelector('[role="dialog"][aria-modal="true"]');
      const r = panel?.getBoundingClientRect();
      let next: Perch | null = null;
      // Sat on the middle of its top edge: right by the close button (top-right, 44px) he
      // crowded it, read as part of it, and hid the corner's way out.
      if (r && r.top >= SIZE + 4) next = { top: Math.round(r.top - SIZE + 10), left: Math.round(Math.max(4, r.left + r.width / 2 - SIZE / 2)), side: false };
      // A tall dialog on a wide screen: stand beside it instead, by its top-right corner.
      else if (r && r.right + SIZE + 12 <= window.innerWidth) next = { top: Math.round(r.top + 12), left: Math.round(r.right + 8), side: true };
      setPerch((p) => (p?.top === next?.top && p?.left === next?.left ? p : next));
    };
    measure();
    const id = window.setInterval(measure, 200);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('resize', measure);
    };
  }, [active]);
  return perch;
}

/**
 * Whether a control sits under Alibi's spot right now, and how far down he has to drop to hide
 * behind the phone bar (or the bottom of the screen) with only his hat peeking. Checked as
 * anything scrolls, on resize, and a few times a second for tab switches and new layouts.
 */
function useClearSpot(root: RefObject<HTMLDivElement | null>, active: boolean): { blocked: boolean; drop: number; notebook: boolean } {
  const [state, setState] = useState({ blocked: false, drop: SIZE, notebook: false });
  useEffect(() => {
    if (!active) {
      setState((s) => (s.blocked || s.notebook ? { ...s, blocked: false, notebook: false } : s));
      return;
    }
    let frame = 0;
    let trailing = 0;
    let last = -Infinity;
    const check = () => {
      frame = 0;
      last = performance.now();
      const el = root.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const bar = document.querySelector('[data-phone-action-bar]')?.getBoundingClientRect();
      const floor = bar && bar.height > 0 ? bar.top : window.innerHeight;
      const drop = Math.max(0, Math.round(floor - r.top - PEEK));
      const blocked = coversControl(r, el);
      // Phones only (the bar is there): the notebook tab is open when its sheet is laid out.
      const nb = bar && bar.height > 0 ? document.querySelector('[data-testid="notebook"]')?.getBoundingClientRect() : undefined;
      const notebook = !!nb && nb.width > 0 && nb.height > 0;
      setState((s) => (s.blocked === blocked && s.drop === drop && s.notebook === notebook ? s : { blocked, drop, notebook }));
    };
    // A scroll asks again at most every SCROLL_GAP ms, with one last look once it settles. Each
    // look probes a few dozen points under him, which the browser answers by hit-testing the whole
    // page: run on every frame of a scroll it took a fifth of a phone's time while scrolling.
    const soon = () => {
      if (frame || trailing) return;
      const wait = last + SCROLL_GAP - performance.now();
      if (wait <= 0) frame = requestAnimationFrame(check);
      else
        trailing = window.setTimeout(() => {
          trailing = 0;
          frame = requestAnimationFrame(check);
        }, wait);
    };
    check();
    const id = window.setInterval(check, 300);
    window.addEventListener('scroll', soon, { capture: true, passive: true });
    window.addEventListener('resize', soon);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(trailing);
      window.clearInterval(id);
      window.removeEventListener('scroll', soon, { capture: true });
      window.removeEventListener('resize', soon);
    };
  }, [root, active]);
  return state;
}

/** Fat drops flying off Alibi's head while the clock runs out. */
function SweatDrops() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {[
        { left: '6%', dx: -14, delay: 0 },
        { left: '84%', dx: 14, delay: 0.35 },
        { left: '20%', dx: -8, delay: 0.7 },
      ].map(({ left, dx, delay }) => (
        <motion.span
          key={left}
          className="absolute top-2 size-2.5 rounded-full rounded-tl-none bg-sky-300 shadow"
          style={{ left, rotate: 45 }}
          initial={{ x: 0, y: 0, opacity: 0 }}
          animate={{ x: [0, dx * 0.5, dx], y: [0, -6, 18], opacity: [0, 1, 0] }}
          transition={{ duration: 0.9, delay, repeat: 2, repeatDelay: 0.15, ease: 'easeIn' }}
        />
      ))}
    </span>
  );
}

type Side = 'up' | 'upRight' | 'left';

/** Where the bubble sits round Alibi, its tail and the corner it grows from. */
const SIDES: Record<Side, { place: string; corner: string; tail: string }> = {
  up: {
    place: 'right-0 bottom-full mb-2 origin-bottom-right',
    corner: 'rounded-[1.25rem_1.25rem_0.4rem_1.25rem]',
    tail: '-bottom-[7px] right-6 border-r-2 border-b-2',
  },
  upRight: {
    place: 'left-0 bottom-full mb-2 origin-bottom-left',
    corner: 'rounded-[1.25rem_1.25rem_1.25rem_0.4rem]',
    tail: '-bottom-[7px] left-6 border-r-2 border-b-2',
  },
  left: {
    place: 'right-full top-1 mr-1 origin-right',
    corner: 'rounded-[1.25rem_0.4rem_1.25rem_1.25rem]',
    tail: 'top-3 -right-[7px] border-t-2 border-r-2',
  },
};

/**
 * Above him if that's clear, else above and to the right, else beside his head: the first spot
 * that fits on screen and covers no button (the log's Expand sits right by his wide-screen spot),
 * or failing that the one covering the least.
 */
function pickSide(anchor: DOMRect, w: number, h: number, self: Element | null): Side {
  const spots: [Side, { left: number; top: number; right: number; bottom: number }][] = [
    ['up', { left: anchor.right - w, right: anchor.right, top: anchor.top - 8 - h, bottom: anchor.top - 8 }],
    ['upRight', { left: anchor.left, right: anchor.left + w, top: anchor.top - 8 - h, bottom: anchor.top - 8 }],
    ['left', { left: anchor.left - 4 - w, right: anchor.left - 4, top: anchor.top + 4, bottom: anchor.top + 4 + h }],
  ];
  const fits = spots.filter(([, r]) => onScreen(r));
  if (!fits.length) return spots[0]![0];
  // Nowhere fully clear (a wide screen's spot sits between the action bar, the log's Expand and
  // the notebook): cover as little as possible, so "accuse!" doesn't sit right on top of Accuse.
  let best = fits[0]!;
  let least = Infinity;
  for (const spot of fits) {
    const hits = controlCoverage(spot[1], self);
    if (hits === 0) return spot[0];
    if (hits < least) [best, least] = [spot, hits];
  }
  return best[0];
}

/** A comic speech bubble with a tail pointing at Alibi; pops in big, then settles. */
function SpeechBubble({ bubble, still }: { bubble: Bubble; still: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [side, setSide] = useState<Side>('up');
  // Measured before the first paint, so it never flashes up in the wrong place.
  useLayoutEffect(() => {
    const p = ref.current;
    const anchor = p?.parentElement?.getBoundingClientRect();
    if (!p || !anchor) return;
    setSide(pickSide(anchor, p.offsetWidth, p.offsetHeight, p.closest('[data-companion]')));
  }, []);
  const { place, corner, tail } = SIDES[side];
  // Fewer animations: the bubble just fades in and out, no pop.
  const pop = still
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : {
        initial: { scale: 0, opacity: 0 },
        animate: { scale: [0, 1.1, 1], opacity: 1 },
        exit: { scale: 0.6, opacity: 0, transition: { duration: 0.18, ease: 'easeIn' as const } },
        transition: { duration: 0.38, times: [0, 0.65, 1], ease: 'easeOut' as const },
      };
  return (
    <motion.p
      ref={ref}
      {...pop}
      className={`absolute ${place} ${corner} w-max max-w-[min(15rem,calc(100vw-2rem))] -rotate-1 border-2 border-paper-ink/80 bg-paper px-3 py-1.5 font-hand text-lg leading-tight text-paper-ink shadow-[0_4px_10px_rgb(0_0_0/0.45)]`}
    >
      {bubble.text}
      <span aria-hidden className={`absolute ${tail} size-3 rotate-45 border-paper-ink/80 bg-paper`} />
    </motion.p>
  );
}
