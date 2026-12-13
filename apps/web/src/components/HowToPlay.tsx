'use client';

import { useState, useSyncExternalStore } from 'react';
import { playClack } from '@/lib/sound';
import { Alibi } from './Mascot';
import { RulesManual } from './rules';
import { RulesStyles } from './rules/styles';
import { Modal } from './modal';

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
  label = 'How to play',
  notice,
  children,
  style,
  groups,
}: {
  className?: string;
  /** Words, or an icon: an icon-only label gets the name "How to play". */
  label?: React.ReactNode;
  /** Richer button content in place of the plain label (which then only names it). */
  children?: React.ReactNode;
  style?: React.CSSProperties;
  /** Shown at the top of the open rules: in a game, the clock they now cover. */
  notice?: React.ReactNode;
  /** The room's groups (Who, How, Where, and When only if it's on), so the manual names just those. */
  groups?: readonly string[];
}) {
  const [open, setOpen] = useState(false);
  const seen = useRulesSeen();
  return (
    <>
      {!seen && <RulesStyles />}
      <button
        className={`${className} ${seen ? '' : 'wm-r-glow'}`}
        style={style}
        onClick={() => {
          markRulesSeen();
          setOpen(true);
          // A few typewriter keys as the manual comes out (silent with sound off).
          [0, 70, 150].forEach((ms) => window.setTimeout(playClack, ms));
        }}
        // Icon-only labels need a name; a worded one ("Case manual") keeps its visible words.
        aria-label={children ? undefined : typeof label === 'string' && /[a-z]/i.test(label) ? undefined : 'How to play'}
        data-testid="how-to-play"
      >
        {children ?? label}
      </button>
      <Modal open={open} title={<RulesHeader />} labelledBy="how-to-play-title" onClose={() => setOpen(false)}>
        {/* Pinned, so it stays in view however far down the rules you read. */}
        {notice && <div className="sticky -top-4 z-10 -mt-3 bg-panel pt-4 sm:-top-5 sm:pt-5">{notice}</div>}
        <HowToPlay groups={groups} />
        <button className="btn-primary mt-5 w-full" onClick={() => setOpen(false)}>
          Got it
        </button>
      </Modal>
    </>
  );
}

/** The manual's cover line: Alibi and the typed title. Inline only: it sits in the h2. */
function RulesHeader() {
  return (
    <span className="flex items-center gap-3">
      <Alibi size={44} title={null} className="shrink-0" />
      <span className="flex min-w-0 flex-col">
        <span className="font-mono text-[11px] tracking-widest text-muted uppercase">Case manual · form WM-0</span>
        <span className="font-display text-xl leading-tight tracking-wide uppercase">How to play</span>
      </span>
    </span>
  );
}

/** The dialog body: the whole case manual, typed on ruled paper. */
export function HowToPlay({ groups }: { groups?: readonly string[] } = {}) {
  return (
    <div className="ruled -mx-1 border-l-2 border-accent/30 px-3 py-2">
      <RulesManual layout="dialog" groups={groups} />
    </div>
  );
}
