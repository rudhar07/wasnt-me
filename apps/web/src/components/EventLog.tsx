'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { describe, type EventLine } from '@/lib/events';
import { useFewerAnimations } from '@/lib/motionPref';

const TONE: Record<EventLine['tone'], string> = {
  normal: '',
  muted: 'text-muted',
  good: 'text-ok',
  bad: 'text-bad',
  private: 'text-ink bg-accent/10 border-l-2 border-accent',
};

export function EventLog({ game }: { game: PlayerView }) {
  const lines = useMemo(() => game.log.map((e) => describe(game, e)).filter((l): l is EventLine => !!l), [game]);
  const list = useRef<HTMLOListElement>(null);
  const fewer = useFewerAnimations();
  // Only lines logged while you're watching slide in; the history you load into just sits there.
  const [seenAtMount] = useState(() => (game.log.length ? game.log[game.log.length - 1]!.seq : 0));
  useEffect(() => {
    // Scroll only the log itself (scrollIntoView would also scroll the whole page).
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);

  return (
    <div className="panel flex min-h-0 flex-1 flex-col">
      <h2 className="panel-title border-b border-line p-3">Incident log</h2>
      <ol ref={list} className="relative min-h-0 flex-1 overflow-y-auto p-2 font-mono text-xs leading-relaxed" aria-live="polite" data-testid="event-log">
        {lines.map((l) =>
          // "Turn 3 · Arjun" is a chapter break, not an event: a thin rule that splits the log into turns.
          l.icon === '▸' ? (
            <motion.li
              key={l.seq}
              initial={fewer || l.seq <= seenAtMount ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-2 flex items-center gap-2 px-2 pt-1 pb-0.5 text-[10px] tracking-widest text-muted uppercase first:mt-0"
            >
              <span className="shrink-0">{l.text}</span>
              <span aria-hidden className="h-px flex-1 bg-line" />
            </motion.li>
          ) : (
            <motion.li
              key={l.seq}
              // A new line slides in from the left and fades up. Opacity and transform only, so
              // the list's height (and the scroll to the newest line) is right from the first frame.
              initial={fewer || l.seq <= seenAtMount ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className={`flex gap-2 rounded px-2 py-1 ${TONE[l.tone]}`}
            >
              <span aria-hidden className="w-5 shrink-0 text-center">
                {l.icon}
              </span>
              <span>
                {l.tone === 'private' && <span className="sr-only">Private: </span>}
                {l.text}
                {l.tone === 'private' && <span className="ml-1 text-[10px] text-accent">🔒 private</span>}
              </span>
            </motion.li>
          ),
        )}
      </ol>
    </div>
  );
}
