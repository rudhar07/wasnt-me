'use client';

import type { LogEntry, PlayerId } from '@wasnt-me/engine';
import { useEffect, useRef, useState } from 'react';

/** How long a "skip" tag stays on a chip. */
const SHOW_MS = 1600;

export interface Skip {
  player: PlayerId;
  /** Unique per skip (the log seq), so a player skipped again later replays the tag. */
  key: number;
}

/**
 * Players whose turn was just skipped (serving a PIP, away, or timed out), read from new
 * `turnSkipped` log entries, in the order they happened. Those entries are public, so this
 * never reveals anything. Skips already in the log when the strip mounted are ignored.
 */
export function useSkips(log: LogEntry[]): Skip[] {
  const lastSeq = useRef<number | null>(null);
  const timers = useRef<number[]>([]);
  const [skips, setSkips] = useState<Skip[]>([]);
  const newest = log.length ? log[log.length - 1]!.seq : 0;
  const logRef = useRef(log);
  logRef.current = log;

  useEffect(() => {
    const seen = lastSeq.current;
    lastSeq.current = newest;
    if (seen === null) return;
    const fresh: Skip[] = logRef.current.flatMap((l) => (l.seq > seen && l.event.type === 'turnSkipped' ? [{ player: l.event.player, key: l.seq }] : []));
    if (!fresh.length) return;
    setSkips((s) => [...s, ...fresh]);
    const keys = new Set(fresh.map((f) => f.key));
    timers.current.push(window.setTimeout(() => setSkips((s) => s.filter((x) => !keys.has(x.key))), SHOW_MS));
  }, [newest]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  return skips;
}
