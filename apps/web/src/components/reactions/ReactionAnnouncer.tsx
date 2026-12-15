'use client';

import { useEffect, useRef, useState } from 'react';
import { playIfOn } from '@/lib/sound';
import { REACTION_WORDS, useShownReactions } from './store';

/** At most one reaction read out in this long, so a table trading reactions doesn't talk over the game. */
export const ANNOUNCE_GAP_MS = 4_000;
/** At most one paper rustle in this long. */
const SOUND_GAP_MS = 1_200;

/** How many announcers sit inside an open dialog right now (the incident report's). */
let inDialog = 0;

/**
 * Says other players' reactions to a screen reader ("Priya reacts: Suspicious"), politely and
 * rate-limited (the rest are skipped, never queued), and gives a very soft paper rustle when sound
 * is on. Your own reactions aren't read back to you.
 */
export function ReactionAnnouncer({
  players,
  meId,
  dialog = false,
}: {
  players: ReadonlyArray<{ id: string; name: string }>;
  meId: string | undefined;
  /**
   * Inside a modal dialog. A screen reader stops listening to anything outside a modal dialog, so
   * one inside it does the talking while it's open, and the page's own stays quiet (no rustle
   * either), or each reaction would be read and rustled twice where both are heard.
   */
  dialog?: boolean;
}) {
  const shown = useShownReactions();
  const [text, setText] = useState('');
  // What was already showing when this one appeared (the report opening over a reaction) isn't news.
  const [already] = useState(() => new Set([...shown.values()].map((r) => r.key)));
  const seen = useRef(already);
  const spokeAt = useRef<number | null>(null);
  const rustledAt = useRef(0);
  const namesRef = useRef(players);
  namesRef.current = players;

  useEffect(() => {
    if (!dialog) return;
    inDialog += 1;
    return () => {
      inDialog -= 1;
    };
  }, [dialog]);

  useEffect(() => {
    const now = Date.now();
    const quiet = !dialog && inDialog > 0;
    for (const r of shown.values()) {
      if (seen.current.has(r.key)) continue;
      seen.current.add(r.key);
      if (r.from === meId || quiet) continue;
      if (now - rustledAt.current >= SOUND_GAP_MS) {
        rustledAt.current = now;
        playIfOn('rustle');
      }
      if (spokeAt.current !== null && now - spokeAt.current < ANNOUNCE_GAP_MS) continue;
      const name = namesRef.current.find((p) => p.id === r.from)?.name;
      if (!name) continue;
      spokeAt.current = now;
      setText(`${name} reacts: ${REACTION_WORDS[r.reaction]}`);
    }
    // Keys only ever grow, so one no longer showing never comes back.
    seen.current = new Set([...shown.values()].map((r) => r.key));
  }, [shown, meId, dialog]);

  // Cleared once said, so the same words next time are news again.
  useEffect(() => {
    if (!text) return;
    const t = window.setTimeout(() => setText(''), ANNOUNCE_GAP_MS);
    return () => window.clearTimeout(t);
  }, [text]);

  return (
    <span className="sr-only" aria-live="polite" data-testid="reaction-news">
      {text}
    </span>
  );
}
