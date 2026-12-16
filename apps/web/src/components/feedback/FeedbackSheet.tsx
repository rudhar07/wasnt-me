'use client';

// The Duolingo-style "Nice!" / "Oops" sheet: slides up from the bottom after something
// happens to you, says it big, then gets out of the way.
import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { haptic } from '@/lib/haptics';
import { useFewerAnimations } from '@/lib/motionPref';
import { useBottomBarHeight } from '../useBottomBarHeight';
import { play } from '@/lib/sound';
import { Alibi } from '../Mascot';
import type { FeedbackItem, FeedbackTone } from './feedback';
import { useFeedback } from './useFeedback';
import { Ink } from '../icons/Ink';

const TONE: Record<FeedbackTone, { border: string; tint: string; text: string }> = {
  good: { border: 'border-ok', tint: 'bg-ok/15', text: 'text-ok' },
  info: { border: 'border-pen', tint: 'bg-pen/10', text: 'text-pen' },
  warn: { border: 'border-warn', tint: 'bg-warn/15', text: 'text-warn' },
  bad: { border: 'border-bad', tint: 'bg-bad/15', text: 'text-bad' },
};

/**
 * Personal feedback for the player at this screen. Mount once, anywhere in the game screen.
 * onShowing hears whether a sheet is up (true as one lands, false once the queue is empty), so the
 * screen can hold other things back without running a second copy of useFeedback.
 */
export function FeedbackSheet({
  game,
  soundOn,
  held = false,
  onShowing,
}: {
  game: PlayerView;
  soundOn: boolean;
  held?: boolean;
  onShowing?: (showing: boolean) => void;
}) {
  const { item, dismiss } = useFeedback(game, held);
  const showing = !!item;
  // Taps go through the sheet, but it still hides whatever sits under it (on a phone, the
  // bottom rows of the notebook and its Answer? column). Once the player gets on with the game
  // (a tap, a scroll, a key), the sheet has made its point: it slides away at once rather than
  // sit over the cell they're about to mark. A short grace first, so the tap still in progress
  // when it lands (Got it, a card shown) doesn't sweep it away before it's read.
  useEffect(() => {
    if (!item) return;
    const seq = item.seq;
    const go = () => dismiss(seq);
    let armed = false;
    const t = window.setTimeout(() => {
      armed = true;
      window.addEventListener('pointerdown', go, { capture: true, passive: true });
      window.addEventListener('wheel', go, { capture: true, passive: true });
      window.addEventListener('keydown', go, true);
    }, DISMISS_GRACE_MS);
    return () => {
      window.clearTimeout(t);
      if (!armed) return;
      window.removeEventListener('pointerdown', go, true);
      window.removeEventListener('wheel', go, true);
      window.removeEventListener('keydown', go, true);
    };
  }, [item, dismiss]);
  const onShowingRef = useRef(onShowing);
  onShowingRef.current = onShowing;
  useEffect(() => onShowingRef.current?.(showing), [showing]);
  // Unmounting takes the sheet with it.
  useEffect(() => () => onShowingRef.current?.(false), []);
  const fewer = useFewerAnimations();
  // On phones it rests on top of the action bar, never over it, so End turn / Show card stay
  // tappable. The clip trims the panel's below-the-edge run-off there; Alibi still leaps out the top.
  const bar = useBottomBarHeight();
  // On a laptop the buttons are at the foot of the board, with the log under them: from the bottom
  // of the window the sheet covered both. It rests on top of them there too, as wide as the board.
  const spot = useBoardSpot(showing && bar === null);
  return (
    <>
      {/* Visual only, and says nothing of its own to a screen reader: every sheet is about a log
          line the incident log (or, on a phone's other tabs, its stand-in) has just read out, so
          a spoken copy only repeated it ("Private: You showed Beep the Intern." then "Sent! You
          showed Beep the Intern."). feedback.test.ts checks each sheet has its log line. */}
      {/* Taps go straight through to the board: a sheet that closed on tap ate the first tap or
          two on the cards under it. */}
      <div
        aria-hidden
        // A sideways phone has height for little more than a row of cards: there it's a small
        // note in the corner above the bar's right end instead of a band across the whole board.
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[35] short:left-auto short:right-2 short:w-[min(24rem,calc(100vw-1rem))]"
        style={bar ? { bottom: bar, clipPath: 'inset(-100vh 0 0 0)' } : spot ? { ...spot, right: 'auto', clipPath: 'inset(-100vh -100vw 0 -100vw)' } : undefined}
      >
        <AnimatePresence mode="wait">{item && <Sheet key={item.seq} item={item} soundOn={soundOn} fewer={fewer} compact={!!bar || !!spot} />}</AnimatePresence>
      </div>
    </>
  );
}

/** Where the top of the board's own action bar (wide screens) is, for a sheet to rest on, while `on`. */
function useBoardSpot(on: boolean): { left: number; width: number; bottom: number } | null {
  const [spot, setSpot] = useState<{ left: number; width: number; bottom: number } | null>(null);
  useLayoutEffect(() => {
    // Kept once the sheet goes: it's still sliding away from there.
    const bar = on ? document.querySelector<HTMLElement>('[data-board-actions]') : null;
    if (!bar) return;
    const measure = () => {
      const r = bar.getBoundingClientRect();
      setSpot(r.height > 0 ? { left: r.left, width: r.width, bottom: Math.round(window.innerHeight - r.top) } : null);
    };
    measure();
    // The bar grows and shrinks with its buttons, and moves with the window and the log's height.
    const ro = new ResizeObserver(measure);
    ro.observe(bar);
    if (bar.parentElement) ro.observe(bar.parentElement);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [on]);
  return spot;
}

/** How long a sheet stays put before the player's next tap, scroll or key sends it away. */
const DISMISS_GRACE_MS = 700;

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

function Sheet({ item, soundOn, fewer, compact }: { item: FeedbackItem; soundOn: boolean; fewer: boolean; compact: boolean }) {
  const tone = TONE[item.tone];
  // Once per item, as it lands. soundOn is read at that moment, not watched.
  const sound = useRef(soundOn);
  useEffect(() => {
    if (sound.current && item.sfx) play(item.sfx);
    if (!item.buzzed) haptic(item.tone === 'bad' ? 'wrong' : item.tone === 'good' ? 'shown' : 'tap');
  }, [item]);
  const enter = fewer ? FADE : BOUNCE;
  return (
    <motion.div
      initial={enter.initial}
      animate={enter.animate}
      exit={enter.exit}
      className={`relative w-full select-none drop-shadow-[0_-8px_18px_rgb(28_26_23/0.35)] ${tone.border}`}
    >
      {/* The panel runs on below the screen edge, so the overshoot never shows a gap underneath. */}
      <div aria-hidden className="torn absolute inset-x-0 -top-2 -bottom-16 bg-panel">
        {/* A torn-off note: ruled-paper tint, with a coloured rule along its top edge. */}
        <div className={`size-full border-t-4 ${tone.border} ${tone.tint}`} />
      </div>
      <motion.div
        // Bad news gets a hard head-shake once the sheet has landed.
        animate={item.tone === 'bad' && !fewer ? { x: [0, -16, 14, -11, 8, -4, 0] } : undefined}
        transition={{ delay: 0.3, duration: 0.5, ease: 'easeInOut' }}
        // Over the phone's action bar it's a slimmer note (smaller Alibi, tighter type, no
        // safe-area run-off: the bar below already clears the home indicator), so it hides less of
        // the notebook rows and Answer? column above the bar.
        className={`relative mx-auto flex max-w-xl items-center gap-2 px-4 min-[360px]:gap-3 short:gap-2 short:px-3 ${compact ? 'pt-2.5 pb-2 short:py-1.5' : 'pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]'}`}
      >
        {/* Alibi leaps out over the top edge, squashes on landing and bounces once more. */}
        <div className={`relative shrink-0 ${compact ? '-mt-6 [&_svg]:size-14 short:-mt-3 short:[&_svg]:size-10' : '-mt-10 max-[359px]:[&_svg]:size-14'}`}>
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
            className={`origin-left font-display ${compact ? 'text-xl short:text-base' : 'text-2xl'} leading-tight tracking-wide text-balance break-words uppercase ${tone.text}`}
          >
            {item.headline}
          </motion.p>
          <p className={`font-hand leading-snug break-words text-ink ${compact ? 'text-base short:text-sm' : 'mt-1 text-lg'}`}>{item.detail}</p>
        </div>
      </motion.div>
    </motion.div>
  );
}

// Ink stars and sparkles mixed with plain confetti specks.
const SPARKS = ['star', 'sparkle', '■', 'star', '●', 'sparkle', '■', 'star', '●', 'sparkle', '■', '●'] as const;
const SPARK_COLORS = ['text-ok', 'text-warn', 'text-accent-text', 'text-pen'];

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
            {s === 'star' || s === 'sparkle' ? <Ink name={s} size={16} weight="fill" /> : s}
          </motion.span>
        );
      })}
    </div>
  );
}
