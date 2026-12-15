'use client';

import type { PlayerId, PlayerView } from '@wasnt-me/engine';

export interface Point {
  x: number;
  y: number;
}

/**
 * Where a player "sits", as an offset from the middle of the screen: the centre of their chip
 * in the players strip if it's on screen, otherwise a spot along the top edge by seat.
 * Read once when a moment starts; nothing here touches the page.
 */
export function seatOffset(game: PlayerView, id: PlayerId | null): Point {
  if (typeof window === 'undefined') return { x: 0, y: -200 };
  const w = window.innerWidth;
  const h = window.innerHeight;
  const player = id ? game.players.find((p) => p.id === id) : undefined;
  if (!player) return { x: w * 0.6, y: -h * 0.2 };
  const chip = document.querySelector(`[data-testid="player-${CSS.escape(player.name)}"]`);
  const r = chip?.getBoundingClientRect();
  let x: number;
  let y: number;
  if (r && r.width > 0) {
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  } else {
    const n = Math.max(1, game.players.length);
    x = ((player.seat + 0.5) / n) * w;
    y = 48;
  }
  // Keep it on screen, so a chip scrolled out of the strip still gives a sensible direction.
  x = Math.min(Math.max(x, 24), w - 24);
  y = Math.min(Math.max(y, 24), h - 24);
  return { x: x - w / 2, y: y - h / 2 };
}

/**
 * Where the table moments play: the part of the case board on screen, as its middle (an offset
 * from the middle of the screen, like seatOffset), its half-width and its top edge. A theory's
 * case file and a shown card stay over the board, so on a laptop they never cover the notebook
 * beside it (or the hand on the other side). No board on screen (a phone on the Notebook tab):
 * the whole screen.
 */
export interface Stage {
  centre: Point;
  half: number;
  top: number;
}

export function boardStage(): Stage {
  if (typeof window === 'undefined') return { centre: { x: 0, y: 0 }, half: 200, top: -400 };
  const w = window.innerWidth;
  const h = window.innerHeight;
  const r = document.querySelector('[data-testid="board"]')?.getBoundingClientRect();
  // Only the part of the board that's on screen: on a phone it runs on below the fold.
  const top = r ? Math.max(r.top, 0) : 0;
  const bottom = r ? Math.min(r.bottom, h) : 0;
  if (!r || r.width < 200 || bottom - top < 200) return { centre: { x: 0, y: 0 }, half: w / 2, top: -h / 2 };
  return { centre: { x: r.left + r.width / 2 - w / 2, y: (top + bottom) / 2 - h / 2 }, half: r.width / 2, top: top - h / 2 };
}

/** x pulled in so something `margin` px either side of it stays over the stage. */
export function clampX(x: number, stage: Stage, margin: number): number {
  const room = Math.max(0, stage.half - margin);
  return Math.min(Math.max(x, stage.centre.x - room), stage.centre.x + room);
}

/**
 * How far sideways to nudge something centred on the screen so it's centred over the case board
 * instead: on a laptop the notebook is wider than the hand, so the middle of the screen is off the
 * board's. Sideways only: on a phone the board is the full width, and nothing moves.
 */
export function boardShift(): { transform: string } {
  return { transform: `translateX(${Math.round(boardStage().centre.x)}px)` };
}
