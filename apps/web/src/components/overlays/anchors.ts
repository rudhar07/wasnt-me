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
