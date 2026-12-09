'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { useEffect, useState } from 'react';
import { Alibi } from '../Mascot';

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
  if (game.phase === 'GAME_OVER') return null;

  return (
    <div
      // Until the bar is measured (and on wide screens) the classes place it: ~150px bar on phones.
      className="pointer-events-none fixed right-3 bottom-[calc(10rem+env(safe-area-inset-bottom))] z-30 lg:right-auto lg:bottom-[228px] lg:left-4"
      style={barHeight !== null ? { bottom: barHeight + GAP } : undefined}
    >
      <button type="button" aria-label="Alibi" className="pointer-events-auto block rounded-full">
        <Alibi size={SIZE} mood="shrug" animated title={null} />
      </button>
    </div>
  );
}
