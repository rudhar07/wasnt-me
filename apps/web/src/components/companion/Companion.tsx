'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi } from '../Mascot';
import { useCompanion, type Bubble } from './useCompanion';

const SIZE = 64;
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
export function Companion({ game }: { game: PlayerView; clockOffset: number; notesSolved: boolean }) {
  const barHeight = useBottomBarHeight();
  const { mood, bubble } = useCompanion(game);
  const still = useFewerAnimations();
  if (game.phase === 'GAME_OVER') return null;

  return (
    <div
      // Until the bar is measured (and on wide screens) the classes place it: ~150px bar on phones.
      className="pointer-events-none fixed right-3 bottom-[calc(10rem+env(safe-area-inset-bottom))] z-30 lg:right-auto lg:bottom-[228px] lg:left-4"
      style={barHeight !== null ? { bottom: barHeight + GAP } : undefined}
    >
      {/* Always in the page, so screen readers hear each new line as it pops in. */}
      <div aria-live="polite" className="absolute right-0 bottom-full mb-2 lg:right-auto lg:left-0">
        <AnimatePresence>{bubble && <SpeechBubble key={bubble.id} bubble={bubble} />}</AnimatePresence>
      </div>
      <button type="button" aria-label="Alibi" className="pointer-events-auto block rounded-full">
        {/* Idle life: a slow bob with breathing inside it. */}
        <span className={`block ${still ? '' : 'alibi-bob'}`}>
          <span className={`block ${still ? '' : 'alibi-breathe'}`}>
            <Alibi size={SIZE} mood={mood} animated title={null} />
          </span>
        </span>
      </button>
    </div>
  );
}

/** A comic speech bubble with a tail pointing down at Alibi; pops in big, then settles. */
function SpeechBubble({ bubble }: { bubble: Bubble }) {
  return (
    <motion.p
      className="relative w-max max-w-[min(15rem,calc(100vw-2rem))] origin-bottom-right rounded-2xl border-2 border-accent bg-ink px-3 py-2 text-sm leading-snug font-extrabold text-bg shadow-xl lg:origin-bottom-left"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: [0, 1.1, 1], opacity: 1 }}
      exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.18, ease: 'easeIn' } }}
      transition={{ duration: 0.38, times: [0, 0.65, 1], ease: 'easeOut' }}
    >
      {bubble.text}
      <span
        aria-hidden
        className="absolute -bottom-[7px] right-6 size-3 rotate-45 border-r-2 border-b-2 border-accent bg-ink lg:right-auto lg:left-6"
      />
    </motion.p>
  );
}
