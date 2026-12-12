'use client';

import { useState, useSyncExternalStore } from 'react';
import { Alibi } from './Mascot';
import { RulesDetails, RulesQuick } from './rules';
import { RulesStyles } from './rules/styles';
import { GameInfoChips } from './tags';
import { Modal } from './ui';

// Until this browser has opened the rules once, every How to play button glows to point
// first-timers at it. All the buttons on screen stop together.
const SEEN_KEY = 'wm:rules-seen';
const seenListeners = new Set<() => void>();
let seenCache: boolean | null = null;

function readSeen(): boolean {
  if (seenCache === null) {
    try {
      seenCache = window.localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      seenCache = false;
    }
  }
  return seenCache;
}

function markRulesSeen(): void {
  if (readSeen()) return;
  seenCache = true;
  try {
    window.localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Not saved: it just glows again on the next visit.
  }
  seenListeners.forEach((fn) => fn());
}

function useRulesSeen(): boolean {
  return useSyncExternalStore(
    (fn) => {
      seenListeners.add(fn);
      return () => seenListeners.delete(fn);
    },
    readSeen,
    // No glow in the server render, so the first paint never flickers one on and off.
    () => true,
  );
}

/** A "How to play" button plus the full rules. Usable anywhere: landing, lobby, in game. */
export function HowToPlayButton({
  className = 'btn-ghost',
  label = '📖 How to play',
  notice,
}: {
  className?: string;
  label?: string;
  /** Shown at the top of the open rules: in a game, the clock they now cover. */
  notice?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const seen = useRulesSeen();
  return (
    <>
      {!seen && <RulesStyles />}
      <button
        className={`${className} ${seen ? '' : 'wm-r-glow'}`}
        onClick={() => {
          markRulesSeen();
          setOpen(true);
        }}
        // Icon-only labels (❓) need a name; a worded one ("📖 Rules") keeps its visible words.
        aria-label={/[a-z]/i.test(label) ? undefined : 'How to play'}
        data-testid="how-to-play"
      >
        {label}
      </button>
      <Modal open={open} title={<RulesHeader />} labelledBy="how-to-play-title" onClose={() => setOpen(false)}>
        {/* Pinned, so it stays in view however far down the rules you read. */}
        {notice && <div className="sticky -top-4 z-10 -mt-3 bg-panel pt-4 sm:-top-5 sm:pt-5">{notice}</div>}
        <HowToPlay />
        <button className="btn-primary mt-5 w-full" onClick={() => setOpen(false)}>
          Got it
        </button>
      </Modal>
    </>
  );
}

/** Alibi, a small "How to play" label and the game's name. Inline only: it sits in the h2. */
function RulesHeader() {
  return (
    <span className="flex items-center gap-3">
      <Alibi size={44} title={null} className="shrink-0" />
      <span className="flex min-w-0 flex-col">
        <span className="text-[11px] font-bold tracking-wide text-muted uppercase">How to play</span>
        <span className="text-xl leading-tight font-extrabold tracking-tight">Wasn’t Me</span>
      </span>
    </span>
  );
}

/** The dialog body: chips, the rules at a glance, then everything else folded away. */
export function HowToPlay() {
  return (
    <div className="flex flex-col gap-4">
      <GameInfoChips />
      <RulesQuick />
      <details className="group rounded-xl border-2 border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-bold text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
          All the details
          <span aria-hidden className="text-base leading-none text-accent transition-transform duration-200 group-open:rotate-180">
            ▾
          </span>
        </summary>
        <div className="border-t-2 border-line px-3 pt-4 pb-4">
          <RulesDetails layout="dialog" />
        </div>
      </details>
    </div>
  );
}
