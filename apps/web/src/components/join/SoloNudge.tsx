'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';

const HIDDEN_KEY = 'wm:solo-nudge-hidden';

function readHidden(): boolean {
  try {
    return localStorage.getItem(HIDDEN_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberHidden() {
  try {
    localStorage.setItem(HIDDEN_KEY, '1');
  } catch {
    // Storage blocked: it stays hidden until the page reloads.
  }
}

/**
 * "Here alone? Try a game vs bots": a slim bar for someone who opened the site with nobody
 * around. Play now starts a room that fills itself with bots; ✕ hides it for good.
 */
export function SoloNudge({ onPlay, busy, delay = 0 }: { onPlay: () => void; busy: boolean; delay?: number }) {
  // Shown on the server render, so the buttons below never jump down; tucked away straight after
  // hydration for anyone who already closed it.
  const [open, setOpen] = useState(true);
  // Closed on an earlier visit: drop it at once, without the closing slide that would drag
  // everything below it up on every load.
  const [gone, setGone] = useState(false);
  const fewer = useFewerAnimations();
  useEffect(() => {
    if (readHidden()) setGone(true);
  }, []);

  if (gone) return null;
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="nudge"
          className="overflow-hidden"
          exit={fewer ? { opacity: 0 } : { opacity: 0, height: 0, marginBottom: -12 }}
          transition={{ duration: fewer ? 0.1 : 0.25, ease: 'easeInOut' }}
        >
          <motion.div
            className="flex items-center gap-2 rounded-2xl border-2 border-accent/35 bg-accent/[0.06] py-1.5 pr-1.5 pl-3"
            // Slides in from the side once the headline has landed.
            initial={delay ? { opacity: 0, x: -24 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', bounce: 0.45, duration: 0.55, delay, opacity: { duration: 0.2, delay } }}
          >
            <span aria-hidden className="text-xl leading-none">
              👋
            </span>
            <p className="min-w-0 flex-1 text-sm leading-snug text-muted">
              <b className="text-ink">Here alone?</b> Try a game vs bots
            </p>
            <button type="button" className="btn-primary min-h-9 shrink-0 rounded-full px-3 text-xs whitespace-nowrap" onClick={onPlay} disabled={busy}>
              Play now <span aria-hidden>→</span>
            </button>
            <button
              type="button"
              aria-label="Hide this tip"
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-panel-2 hover:text-ink"
              onClick={() => {
                rememberHidden();
                setOpen(false);
              }}
            >
              <span aria-hidden>✕</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
