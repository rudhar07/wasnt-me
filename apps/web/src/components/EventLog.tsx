'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { describe, type EventLine } from '@/lib/events';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink, type InkName } from '@/components/icons/Ink';
import { CardIcon } from '@/lib/cardIcons';

const TONE: Record<EventLine['tone'], string> = {
  normal: '',
  muted: 'text-muted',
  good: 'text-ok',
  bad: 'text-bad',
  private: 'text-ink bg-accent/10 border-l-2 border-accent',
};

/**
 * The incident log. `compact`: on a laptop window too short to show the whole board above it, it
 * folds down to one line (the title, the newest line, Expand); the list stays on the page for
 * screen readers, so its new lines are still announced. On phones it's the full log either way.
 */
/** The folded line has no row of its own to tint: a private line is just in the ink. */
const TONE_LINE: Record<EventLine['tone'], string> = { ...TONE, private: 'text-ink' };

export function EventLog({
  game,
  expand,
  compact = false,
  action,
}: {
  game: PlayerView;
  expand?: { open: boolean; onToggle: () => void };
  compact?: boolean;
  /** A button for the title bar, wide screens only (the game-over Incident report). */
  action?: ReactNode;
}) {
  const lines = useMemo(() => game.log.map((e) => describe(game, e)).filter((l): l is EventLine => !!l), [game]);
  // The newest event for the folded line, not the "Turn 3 · Arjun" chapter break.
  const newest = useMemo(() => lines.findLast((l) => l.icon !== 'turn') ?? null, [lines]);
  const list = useRef<HTMLOListElement>(null);
  const fewer = useFewerAnimations();
  // Only lines logged while you're watching slide in; the history you load into just sits there.
  // Log numbers start again in every game: a reconnect straight into a new one takes its history
  // as the new starting point, or none of its lines would slide in until it passed the old count.
  const lastSeq = () => (game.log.length ? game.log[game.log.length - 1]!.seq : 0);
  const [seenFrom, setSeenFrom] = useState(() => ({ gameId: game.gameId, seq: lastSeq() }));
  if (seenFrom.gameId !== game.gameId) setSeenFrom({ gameId: game.gameId, seq: lastSeq() });
  const seenAtMount = seenFrom.gameId === game.gameId ? seenFrom.seq : lastSeq();
  // Follow new lines only while you're at the bottom. Scrolled up to read back, you stay put
  // and a "new lines" pill counts what arrived.
  const atBottom = useRef(true);
  const [missed, setMissed] = useState(0);
  const seenCount = useRef(lines.length);
  const toBottom = () => {
    // Scroll only the log itself (scrollIntoView would also scroll the whole page).
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
    atBottom.current = true;
    setMissed(0);
  };
  useEffect(() => {
    const added = lines.length - seenCount.current;
    seenCount.current = lines.length;
    if (atBottom.current) toBottom();
    else if (added > 0) setMissed((n) => n + added);
  }, [lines.length]);
  // A rematch starts a new log: the old game's "new lines" count means nothing in it.
  useEffect(() => {
    seenCount.current = lines.length;
    toBottom();
    // Only on a new game; lines.length is just the count it starts from.
  }, [game.gameId]);
  // Stay on the newest line when the log itself changes size: shrunk back from Expand, or
  // shown again (a hidden phone tab can't be scrolled, so lines that came in meanwhile would
  // open on the oldest page of the log instead).
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (atBottom.current && el.clientHeight > 0) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    // The manila folder is lighter than the desk, so the desk's muted, red and green inks fall
    // under 4.5:1 on it (the title and turn breaks ~3.9:1, a red line ~3.6:1 at the folder's top).
    // Lighter inks of the same hues, for this folder only.
    <div className="case-folder flex min-h-0 flex-1 flex-col [--color-accent-text:var(--color-red-pale)] [--color-bad:var(--color-red-pale)] [--color-muted:#c2b496] [--color-ok:#8fcb9f]">
      <div className={`flex items-center justify-between gap-2 border-b border-line p-3 lg:py-2 ${compact ? 'lg:flex-1 lg:gap-3 lg:border-b-0 lg:py-1' : ''}`}>
        <h2 className="panel-title shrink-0">Incident log</h2>
        {compact && (
          <p aria-hidden className={`hidden min-w-0 flex-1 items-center gap-2 font-ui text-[13px] lg:flex ${newest ? TONE_LINE[newest.tone] : 'text-muted'}`}>
            {newest && (
              <span className="flex w-5 shrink-0 justify-center">
                {newest.card ? <CardIcon cardId={newest.card} size={15} /> : <Ink name={newest.icon as InkName} size={15} />}
              </span>
            )}
            <span className="truncate" title={newest?.text}>
              {newest?.text ?? 'Nothing yet.'}
            </span>
          </p>
        )}
        {action && <div className="ml-auto hidden shrink-0 lg:block">{action}</div>}
        {expand && (
          <button type="button" className="btn-ghost hidden shrink-0 px-2.5 py-1 text-xs lg:inline-flex" aria-expanded={expand.open} onClick={expand.onToggle}>
            <span aria-hidden>{expand.open ? '▾' : '▴'}</span>
            {expand.open ? 'Shrink' : 'Expand'}
          </button>
        )}
      </div>
      <div className={`relative flex min-h-0 flex-1 flex-col ${compact ? 'lg:sr-only' : ''}`}>
        <ol
          ref={list}
          className="relative min-h-0 flex-1 overflow-y-auto p-2 font-ui text-[13px] leading-relaxed"
          aria-live="polite"
          // Focusable, so the keyboard can scroll back through it with the arrow keys (Safari
          // never puts a scrolling box in the Tab order by itself).
          tabIndex={compact ? -1 : 0}
          aria-label="Incident log"
          data-testid="event-log"
          onScroll={(e) => {
            const el = e.currentTarget;
            const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
            atBottom.current = bottom;
            if (bottom) setMissed(0);
          }}
        >
          {lines.map((l) =>
            // "Turn 3 · Arjun" is a chapter break, not an event: a thin rule that splits the log into turns.
            l.icon === 'turn' ? (
              <motion.li
                key={`${game.gameId}:${l.seq}`}
                initial={fewer || l.seq <= seenAtMount ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-2 flex items-center gap-2 px-2 pt-1 pb-0.5 font-mono text-[10px] tracking-widest text-muted uppercase first:mt-0"
              >
                <span className="shrink-0">{l.text}</span>
                <span aria-hidden className="h-px flex-1 bg-line" />
              </motion.li>
            ) : (
              <motion.li
                key={`${game.gameId}:${l.seq}`}
                // A new line slides in from the left and fades up. Opacity and transform only, so
                // the list's height (and the scroll to the newest line) is right from the first frame.
                initial={fewer || l.seq <= seenAtMount ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className={`flex gap-2 rounded-sm px-2 py-1 ${TONE[l.tone]}`}
              >
                <span aria-hidden className="flex w-5 shrink-0 justify-center pt-px">
                  {l.card ? <CardIcon cardId={l.card} size={15} /> : <Ink name={l.icon} size={15} />}
                </span>
                <span>
                  {l.tone === 'private' && <span className="sr-only">Private: </span>}
                  {l.text}
                  {/* Drawn only: "Private:" above already says it, or each private line ends "… private" read aloud. */}
                  {l.tone === 'private' && (
                    <span aria-hidden className="ml-1 inline-flex items-center gap-0.5 text-[10px] text-accent-text">
                      <Ink name="lock" size={11} /> private
                    </span>
                  )}
                </span>
              </motion.li>
            ),
          )}
        </ol>
        {missed > 0 && !compact && (
          <button
            type="button"
            onClick={toBottom}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-accent/60 bg-panel px-3 py-1 text-xs font-bold text-accent-text shadow-lg shadow-black/40"
          >
            ↓ {missed} new {missed === 1 ? 'line' : 'lines'}
          </button>
        )}
      </div>
    </div>
  );
}
