'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion, useAnimate, type DOMKeyframesDefinition } from 'motion/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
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
 * How high the phone action bar (fixed to the bottom) currently stands, in px, or null when
 * there's none on screen (wide layouts hide it). Follows it as its content grows and shrinks.
 */
function useBottomBarHeight(): number | null {
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    let observed: HTMLElement | null = null;
    const ro = new ResizeObserver(() => measure());
    function find(): HTMLElement | null {
      const bars = Array.from(document.querySelectorAll<HTMLElement>('.fixed.bottom-0.inset-x-0'));
      return bars.find((el) => el.getBoundingClientRect().height > 0) ?? null;
    }
    function measure() {
      const bar = find();
      if (bar !== observed) {
        if (observed) ro.unobserve(observed);
        if (bar) ro.observe(bar);
        observed = bar;
      }
      setHeight(bar ? Math.round(window.innerHeight - bar.getBoundingClientRect().top) : null);
    }
    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
      ro.disconnect();
    };
  }, []);
  return height;
}

/**
 * Alibi, always on the game screen: a little companion floating bottom-right on phones (just
 * above the action bar) and bottom-left on wide screens (above the log, clear of the notebook).
 */
export function Companion({ game, clockOffset, notesSolved }: { game: PlayerView; clockOffset: number; notesSolved: boolean }) {
  const barHeight = useBottomBarHeight();
  const { mood, bubble, move, hurry, lookAt, tipHat, poke } = useCompanion(game, clockOffset, notesSolved);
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

  return (
    <div
      // Until the bar is measured (and on wide screens) the classes place it: ~150px bar on phones.
      className="pointer-events-none fixed right-3 bottom-[calc(10rem+env(safe-area-inset-bottom))] z-30 lg:right-auto lg:bottom-[228px] lg:left-4"
      style={barHeight !== null ? { bottom: barHeight + GAP } : undefined}
    >
      {/* Always in the page, so screen readers hear each new line as it pops in. */}
      <div aria-live="polite" className="absolute right-0 bottom-full mb-2 lg:right-auto lg:left-0">
        <AnimatePresence>{bubble && <SpeechBubble key={bubble.id} bubble={bubble} still={still} />}</AnimatePresence>
      </div>
      <button type="button" aria-label="Alibi" onClick={poke} className="pointer-events-auto block touch-manipulation rounded-full">
        <span ref={scope} className="block origin-bottom">
          {/* Clock nearly out: a nervous tremble. */}
          <motion.span
            className="relative block"
            animate={hurry && !still ? { x: [0, -3, 3, -3, 3, 0], rotate: [0, -5, 5, -4, 4, 0] } : { x: 0, rotate: 0 }}
            transition={hurry && !still ? { duration: 0.45, repeat: Infinity, ease: 'linear' } : { duration: 0.2 }}
          >
            {/* Idle life: a slow bob with breathing inside it. */}
            <span className={`block ${still ? '' : 'alibi-bob'}`}>
              <span className={`block ${still ? '' : 'alibi-breathe'}`}>
                <Alibi size={SIZE} mood={mood} animated lookAt={lookAt} tipHat={tipHat} title={null} />
              </span>
            </span>
            {hurry && !still && <SweatDrops />}
          </motion.span>
        </span>
      </button>
    </div>
  );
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
          transition={{ duration: 0.9, delay, repeat: Infinity, repeatDelay: 0.15, ease: 'easeIn' }}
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
      className="absolute right-0 bottom-0 w-max max-w-[min(15rem,calc(100vw-2rem))] origin-bottom-right rounded-2xl border-2 border-accent bg-ink px-3 py-2 text-sm leading-snug font-extrabold text-bg shadow-xl lg:right-auto lg:left-0 lg:origin-bottom-left"
    >
      {bubble.text}
      <span
        aria-hidden
        className="absolute -bottom-[7px] right-6 size-3 rotate-45 border-r-2 border-b-2 border-accent bg-ink lg:right-auto lg:left-6"
      />
    </motion.p>
  );
}
