'use client';

// The Duolingo-style "Nice!" / "Oops" sheet: slides up from the bottom after something
// happens to you, says it big, then gets out of the way.
import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { Alibi } from '../Mascot';
import type { FeedbackItem, FeedbackTone } from './feedback';
import { useFeedback } from './useFeedback';

const TONE: Record<FeedbackTone, { border: string; tint: string; text: string }> = {
  good: { border: 'border-ok', tint: 'bg-ok/15', text: 'text-ok' },
  info: { border: 'border-sky-400', tint: 'bg-sky-400/15', text: 'text-sky-300' },
  warn: { border: 'border-warn', tint: 'bg-warn/15', text: 'text-warn' },
  bad: { border: 'border-bad', tint: 'bg-bad/15', text: 'text-bad' },
};

/** Personal feedback for the player at this screen. Mount once, anywhere in the game screen. */
export function FeedbackSheet({ game, soundOn }: { game: PlayerView; soundOn: boolean }) {
  const { item, dismiss } = useFeedback(game);
  return (
    // Always mounted so screen readers keep listening; only the sheet itself takes taps.
    <div role="status" aria-live="polite" aria-atomic="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-[35]">
      <AnimatePresence>{item && <Sheet key={item.seq} item={item} onDismiss={() => dismiss(item.seq)} />}</AnimatePresence>
    </div>
  );
}

function Sheet({ item, onDismiss }: { item: FeedbackItem; onDismiss: () => void }) {
  const tone = TONE[item.tone];
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onDismiss}
      className={`pointer-events-auto relative w-full cursor-pointer overflow-hidden border-t-4 bg-panel shadow-[0_-12px_40px_rgb(0_0_0/0.5)] ${tone.border}`}
    >
      <div aria-hidden className={`absolute inset-0 ${tone.tint}`} />
      <div className="relative mx-auto flex max-w-xl items-center gap-3 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="shrink-0">
          <Alibi size={64} mood={item.mood} title={null} />
        </div>
        <div className="min-w-0">
          <p className={`text-2xl leading-tight font-black ${tone.text}`}>{item.headline}</p>
          <p className="mt-1 text-sm text-ink">{item.detail}</p>
        </div>
      </div>
    </motion.div>
  );
}
