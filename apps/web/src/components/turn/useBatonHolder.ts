'use client';

import type { LogEntry, PlayerId } from '@wasnt-me/engine';
import { useFewerAnimations } from '@/lib/motionPref';
import { useEffect, useState } from 'react';

/** How long the baton touches down on each skipped chip on its way past. */
const HOP_MS = 280;

interface Track {
  active: PlayerId | null;
  /** Newest log seq when `active` last changed. */
  seq: number;
  /** Skipped chips the baton still has to hop over, in order. */
  stops: PlayerId[];
}

/**
 * Which chip the baton is in right now. Normally that's the active player, but when the turn
 * jumps past players (serving a PIP, away) the baton first bounces over each of them in turn.
 * Uses only public `turnSkipped` log entries. With reduced motion it goes straight there.
 */
export function useBatonHolder(active: PlayerId | null, log: LogEntry[]): { holder: PlayerId | null; hopping: boolean } {
  const reduced = useFewerAnimations();
  const newest = log.length ? log[log.length - 1]!.seq : 0;
  const [track, setTrack] = useState<Track>({ active, seq: newest, stops: [] });

  // Adjust during render (not in an effect) so the baton never starts towards the wrong chip.
  let current = track;
  if (track.active !== active) {
    const from = track.active;
    const stops: PlayerId[] = [];
    if (!reduced && from && active) {
      for (const l of log) {
        if (l.seq <= track.seq || l.event.type !== 'turnSkipped') continue;
        const id = l.event.player;
        if (id !== from && id !== active && stops[stops.length - 1] !== id) stops.push(id);
      }
    }
    current = { active, seq: newest, stops };
    setTrack(current);
  }

  useEffect(() => {
    if (!track.stops.length) return;
    const id = window.setTimeout(() => setTrack((t) => ({ ...t, stops: t.stops.slice(1) })), HOP_MS);
    return () => window.clearTimeout(id);
  }, [track.stops]);

  const hopping = current.stops.length > 0;
  return { holder: hopping ? current.stops[0]! : active, hopping };
}
