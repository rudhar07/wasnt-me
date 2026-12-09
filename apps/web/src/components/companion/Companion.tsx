'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { Alibi } from '../Mascot';

const SIZE = 64;

/**
 * Alibi, always on the game screen: a little companion floating bottom-right on phones (just
 * above the action bar) and bottom-left on wide screens (above the log, clear of the notebook).
 */
export function Companion({ game }: { game: PlayerView; clockOffset: number; notesSolved: boolean }) {
  if (game.phase === 'GAME_OVER') return null;

  return (
    <div className="pointer-events-none fixed right-3 bottom-[calc(10rem+env(safe-area-inset-bottom))] z-30 lg:right-auto lg:bottom-[228px] lg:left-4">
      <button type="button" aria-label="Alibi" className="pointer-events-auto block rounded-full">
        <Alibi size={SIZE} mood="shrug" animated title={null} />
      </button>
    </div>
  );
}
