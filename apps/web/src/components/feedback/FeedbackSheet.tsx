'use client';

// The Duolingo-style "Nice!" / "Oops" sheet: slides up from the bottom after something
// happens to you, says it big, then gets out of the way.
import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { buzz } from '@/lib/haptics';
import { useFewerAnimations } from '@/lib/motionPref';
import { useBottomBarHeight } from '../useBottomBarHeight';
import { play } from '@/lib/sound';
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
export function FeedbackSheet({ game, soundOn, held = false }: { game: PlayerView; soundOn: boolean; held?: boolean }) {
  const { item, dismiss } = useFeedback(game, held);
  const fewer = useFewerAnimations();
  // On phones it rests on top of the action bar, never over it, so End turn / Show card stay
  // tappable. The clip trims the panel's below-the-edge run-off there; Alibi still leaps out the top.
  const bar = useBottomBarHeight();
  return (
    // Always mounted so screen readers keep listening; only the sheet itself takes taps.
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[35]"
      style={bar ? { bottom: bar, clipPath: 'inset(-100vh 0 0 0)' } : undefined}
    >
      <AnimatePresence mode="wait">{item && <Sheet key={item.seq} item={item} soundOn={soundOn} fewer={fewer} onDismiss={() => dismiss(item.seq)} />}</AnimatePresence>
    </div>
  );
}

/** Shoots up past its resting spot and settles back: a big, bouncy arrival. */
const BOUNCE = {
  initial: { y: '110%' },
  animate: { y: 0, transition: { type: 'spring', stiffness: 520, damping: 22, mass: 0.9 } },
  exit: { y: '115%', transition: { duration: 0.22, ease: [0.5, 0, 0.75, 0] } },
} as const;
/** Fewer animations: it simply fades in and out. */
const FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.2 } },
} as const;

/** A downward swipe this far (px) or this fast (px/s) sends the sheet away. */
const SWIPE_DISTANCE = 50;
const SWIPE_SPEED = 400;

function Sheet({ item, soundOn, fewer, onDismiss }: { item: FeedbackItem; soundOn: boolean; fewer: boolean; onDismiss: () => void }) {
  const tone = TONE[item.tone];
  // Once per item, as it lands. soundOn is read at that moment, not watched.
  const sound = useRef(soundOn);
  useEffect(() => {
    if (sound.current && item.sfx) play(item.sfx);
    buzz(item.tone === 'bad' ? 45 : item.tone === 'good' ? 20 : 12);
  }, [item]);
  // A swipe ends with a click on the sheet, which would also count as a tap.
  const dragged = useRef(false);
  const enter = fewer ? FADE : BOUNCE;
  return (
    <motion.div
      initial={enter.initial}
      animate={enter.animate}
      exit={enter.exit}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.08, bottom: 0.9 }}
      onPointerDown={() => (dragged.current = false)}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={(_, info) => {
        if (info.offset.y > SWIPE_DISTANCE || info.velocity.y > SWIPE_SPEED) onDismiss();
      }}
      onClick={() => {
        if (!dragged.current) onDismiss();
      }}
      className={`pointer-events-auto relative w-full cursor-pointer touch-none border-t-4 select-none shadow-[0_-12px_40px_rgb(0_0_0/0.5)] ${tone.border}`}
    >
      {/* The panel runs on below the screen edge, so the overshoot never shows a gap underneath. */}
      <div aria-hidden className="absolute inset-x-0 top-0 -bottom-16 bg-panel">
        <div className={`size-full ${tone.tint}`} />
      </div>
      <motion.div
        // Bad news gets a hard head-shake once the sheet has landed.
        animate={item.tone === 'bad' && !fewer ? { x: [0, -16, 14, -11, 8, -4, 0] } : undefined}
        transition={{ delay: 0.3, duration: 0.5, ease: 'easeInOut' }}
        className="relative mx-auto flex max-w-xl items-center gap-2 px-4 pt-4 min-[360px]:gap-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {/* Alibi leaps out over the top edge, squashes on landing and bounces once more. */}
        <div className="relative -mt-10 shrink-0 max-[359px]:[&_svg]:size-14">
          <motion.div
            initial={fewer ? false : { y: 30, scaleX: 1, scaleY: 1 }}
            animate={fewer ? undefined : {
              y: [30, -34, 0, -10, 0],
              scaleX: [0.85, 0.9, 1.25, 0.95, 1],
              scaleY: [1.15, 1.12, 0.75, 1.06, 1],
            }}
            transition={{ delay: 0.08, duration: 0.75, times: [0, 0.35, 0.6, 0.8, 1], ease: 'easeOut' }}
            className="origin-bottom drop-shadow-[0_6px_10px_rgb(0_0_0/0.45)]"
          >
            <Alibi size={72} mood={item.mood} title={null} />
          </motion.div>
          {!fewer && (item.tone === 'good' || item.tone === 'info') && <Burst tone={item.tone} />}
        </div>
        <div className="min-w-0">
          <motion.p
            initial={fewer ? false : { scale: 0.6, opacity: 0 }}
            animate={fewer ? undefined : { scale: [0.6, 1.15, 1], opacity: 1 }}
            transition={{ delay: 0.12, duration: 0.45, times: [0, 0.6, 1], ease: 'easeOut' }}
            className={`origin-left text-2xl leading-tight font-black text-balance break-words ${tone.text}`}
          >
            {item.headline}
          </motion.p>
          <p className="mt-1 text-sm break-words text-ink">{item.detail}</p>
        </div>
      </motion.div>
    </motion.div>
  );
}

const SPARKS = ['⭐', '✨', '■', '⭐', '●', '✨', '■', '⭐', '●', '✨', '■', '●'];
const SPARK_COLORS = ['text-ok', 'text-warn', 'text-accent', 'text-sky-300'];

/** Stars and confetti flung out of Alibi as it lands. Spread evenly, with a little wobble. */
function Burst({ tone }: { tone: 'good' | 'info' }) {
  const count = tone === 'good' ? SPARKS.length : 7;
  return (
    <div aria-hidden className="pointer-events-none absolute top-1/3 left-1/2">
      {SPARKS.slice(0, count).map((s, i) => {
        // Mostly upward: from 200deg (left) round to 340deg (right), plus a few low ones.
        const angle = ((200 + (i * 150) / (count - 1) + (i % 3) * 9) * Math.PI) / 180;
        const dist = 62 + ((i * 37) % 40);
        return (
          <motion.span
            key={i}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
            animate={{
              x: Math.cos(angle) * dist,
              y: [0, Math.sin(angle) * dist, Math.sin(angle) * dist + 30],
              scale: [0, 1.3, 0.6],
              opacity: [1, 1, 0],
              rotate: (i % 2 ? 1 : -1) * 220,
            }}
            transition={{ delay: 0.32 + (i % 4) * 0.03, duration: 0.85, ease: 'easeOut' }}
            className={`absolute -translate-1/2 text-base leading-none font-black ${SPARK_COLORS[i % SPARK_COLORS.length]}`}
          >
            {s}
          </motion.span>
        );
      })}
    </div>
  );
}
