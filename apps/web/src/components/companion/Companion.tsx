'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion, useAnimate, type DOMKeyframesDefinition } from 'motion/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { useBottomBarHeight } from '../useBottomBarHeight';
import { Alibi } from '../Mascot';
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
};
/** Space kept between Alibi and the top of the phone action bar. */
const GAP = 10;

/**
 * Alibi, always on the game screen: a little companion floating bottom-right on phones (just
 * above the action bar) and, on wide screens, in the strip Game keeps free at the right end of
 * the log row (left of the notebook, var(--nb-w) wide), where he covers no card, line or button.
 */
export function Companion({
  game,
  clockOffset,
  notesSolved,
  hush = false,
  away = false,
  accusing = false,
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
}) {
  const barHeight = useBottomBarHeight();
  const { mood, bubble, move, hurry, sweating, lookAt, tipHat, tapFoot, peer, poke } = useCompanion(game, clockOffset, notesSolved, accusing);
  const perch = useDialogPerch(accusing);
  const still = useFewerAnimations();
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

  return (
    <div
      // Until the bar is measured (and on wide screens) the classes place it: ~150px bar on phones.
      // A sideways phone has no spare height: he would sit on top of the board's cards, so he sits out.
      className={
        perched
          ? 'pointer-events-none fixed z-[60]'
          : `pointer-events-none fixed right-3 bottom-[calc(10rem+env(safe-area-inset-bottom))] z-30 lg:right-[calc(var(--nb-w)+30px)] lg:bottom-5 short:hidden ${away ? 'invisible' : ''}`
      }
      style={perched ? { top: perch.top, left: perch.left } : barHeight !== null ? { bottom: barHeight + GAP } : undefined}
    >
      {/* Always in the page, so screen readers hear each new line as it pops in. */}
      {/* Ambient chatter: kept out of screen readers, which already get the game's own status lines. */}
      <div aria-hidden className="absolute right-0 bottom-full mb-2">
        <AnimatePresence>{bubble && !hush && !away && bubbleRoom && <SpeechBubble key={bubble.id} bubble={bubble} still={still} />}</AnimatePresence>
      </div>
      <button
        type="button"
        aria-label="Alibi"
        onClick={poke}
        tabIndex={perched ? -1 : undefined}
        className={`block touch-manipulation rounded-full ${perched ? '' : 'pointer-events-auto'}`}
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
    </div>
  );
}

/**
 * Where Alibi sits on the open dialog: on its top edge near the right corner, feet just over the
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
      // Left of the dialog's close button (top-right, 44px), so he never sits on top of it.
      if (r && r.top >= SIZE + 4) next = { top: Math.round(r.top - SIZE + 10), left: Math.round(Math.max(4, r.right - SIZE - 64)), side: false };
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

/** A comic speech bubble with a tail pointing down at Alibi; pops in big, then settles. */
function SpeechBubble({ bubble, still }: { bubble: Bubble; still: boolean }) {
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
      {...pop}
      className="absolute right-0 bottom-0 w-max max-w-[min(15rem,calc(100vw-2rem))] origin-bottom-right -rotate-1 rounded-[1.25rem_1.25rem_0.4rem_1.25rem] border-2 border-paper-ink/80 bg-paper px-3 py-1.5 font-hand text-lg leading-tight text-paper-ink shadow-[0_4px_10px_rgb(0_0_0/0.45)]"
    >
      {bubble.text}
      <span
        aria-hidden
        className="absolute -bottom-[7px] right-6 size-3 rotate-45 border-r-2 border-b-2 border-paper-ink/80 bg-paper"
      />
    </motion.p>
  );
}
