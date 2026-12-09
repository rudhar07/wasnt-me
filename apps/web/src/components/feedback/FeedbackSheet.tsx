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
      // Shoots up past its resting spot and settles back: a big, bouncy arrival.
      initial={{ y: '110%' }}
      animate={{ y: 0, transition: { type: 'spring', stiffness: 520, damping: 22, mass: 0.9 } }}
      exit={{ y: '115%', transition: { duration: 0.22, ease: [0.5, 0, 0.75, 0] } }}
      onClick={onDismiss}
      className={`pointer-events-auto relative w-full cursor-pointer border-t-4 shadow-[0_-12px_40px_rgb(0_0_0/0.5)] ${tone.border}`}
    >
      {/* The panel runs on below the screen edge, so the overshoot never shows a gap underneath. */}
      <div aria-hidden className="absolute inset-x-0 top-0 -bottom-16 bg-panel">
        <div className={`size-full ${tone.tint}`} />
      </div>
      <motion.div
        // Bad news gets a hard head-shake once the sheet has landed.
        animate={item.tone === 'bad' ? { x: [0, -16, 14, -11, 8, -4, 0] } : undefined}
        transition={{ delay: 0.3, duration: 0.5, ease: 'easeInOut' }}
        className="relative mx-auto flex max-w-xl items-center gap-3 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {/* Alibi leaps out over the top edge, squashes on landing and bounces once more. */}
        <motion.div
          initial={{ y: 30, scaleX: 1, scaleY: 1 }}
          animate={{
            y: [30, -34, 0, -10, 0],
            scaleX: [0.85, 0.9, 1.25, 0.95, 1],
            scaleY: [1.15, 1.12, 0.75, 1.06, 1],
          }}
          transition={{ delay: 0.08, duration: 0.75, times: [0, 0.35, 0.6, 0.8, 1], ease: 'easeOut' }}
          className="-mt-10 shrink-0 origin-bottom drop-shadow-[0_6px_10px_rgb(0_0_0/0.45)]"
        >
          <Alibi size={72} mood={item.mood} title={null} />
        </motion.div>
        <div className="min-w-0">
          <motion.p
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: [0.6, 1.15, 1], opacity: 1 }}
            transition={{ delay: 0.12, duration: 0.45, times: [0, 0.6, 1], ease: 'easeOut' }}
            className={`origin-left text-2xl leading-tight font-black ${tone.text}`}
          >
            {item.headline}
          </motion.p>
          <p className="mt-1 text-sm text-ink">{item.detail}</p>
        </div>
      </motion.div>
    </motion.div>
  );
}
