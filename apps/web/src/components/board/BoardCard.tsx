'use client';

import type { Card } from '@wasnt-me/engine';
import { motion, useAnimate } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Confetti, Poof, Sparkles } from './Burst';
import { Hop } from './Hop';
import { LastCardGlow } from './LastCardGlow';
import { StrikeName } from './StrikeName';

/** One suspect card on the board: a toggle button with its emoji, name and any tag. */
export function BoardCard({
  card,
  label,
  tag,
  selected,
  out,
  last,
  hops,
  order,
  cheer,
  wave,
  waveIndex,
  onPick,
}: {
  card: Card;
  /** The button's accessible name. */
  label: string;
  tag: string | null;
  selected: boolean;
  /** Ruled out in the notebook. */
  out: boolean;
  /** The last card standing in its category. */
  last: boolean;
  /** Board-wide hop counter (the notes just pointed at one answer). */
  hops: number;
  /** Where it comes in the board's opening cascade (0 first). */
  order: number;
  /** Goes up each time this card's category is narrowed down to one card. */
  cheer: number;
  /** Goes up each time the theory gets a pick in every category. */
  wave: number;
  /** This card's place in that wave (its row, top first). */
  waveIndex: number;
  onPick: () => void;
}) {
  const fewer = useFewerAnimations();
  const dim = out && !selected;
  const [scope, animate] = useAnimate<HTMLDivElement>();
  // Each jump throws a fresh ring of sparkles.
  const [burst, setBurst] = useState(0);
  // Each time it's newly ruled out (not when it already was on arrival), a puff of smoke.
  const [prevOut, setPrevOut] = useState(out);
  const [poofs, setPoofs] = useState(0);
  if (out !== prevOut) {
    setPrevOut(out);
    if (out) setPoofs((p) => p + 1);
  }

  // Picked: the card leaps up, overshoots and lands a little bigger than the rest.
  const jump = () => {
    setBurst((b) => b + 1);
    animate(
      scope.current,
      { y: [0, -12, 0, 0], scale: [1, 1.16, 0.98, 1.05], rotate: [0, -4, 1, 0] },
      { duration: 0.5, times: [0, 0.3, 0.65, 1], ease: 'easeOut' },
    );
  };

  const wasSelected = useRef(selected);
  useEffect(() => {
    if (selected === wasSelected.current) return;
    wasSelected.current = selected;
    if (selected) jump();
    // Swapped out for another card in its category: it drops back to size with a little wobble.
    else
      animate(
        scope.current,
        { y: [0, 3, 0, 0, 0], scale: [1.05, 0.9, 1.03, 0.99, 1], rotate: [0, -6, 5, -2, 0] },
        { duration: 0.5, ease: 'easeOut' },
      );
  }, [selected]);

  // Its category was just narrowed down to this card: a big double bounce and a confetti pop.
  const [confetti, setConfetti] = useState(0);
  const [prevCheer, setPrevCheer] = useState(cheer);
  if (cheer !== prevCheer) {
    setPrevCheer(cheer);
    if (cheer > prevCheer && last && !out) setConfetti((c) => c + 1);
  }
  useEffect(() => {
    if (confetti === 0) return;
    const rest = wasSelected.current ? 1.05 : 1;
    animate(
      scope.current,
      { y: [0, -20, 0, -7, 0], scale: [rest, 1.22, 0.94, 1.08, rest], rotate: [0, -8, 6, -2, 0] },
      { duration: 0.8, times: [0, 0.25, 0.5, 0.72, 1], ease: 'easeOut', delay: 0.1 },
    );
  }, [confetti]);

  // A pick in every category: the picked cards hop one after another down the board, a wave.
  const firstWave = useRef(wave);
  useEffect(() => {
    if (wave === firstWave.current || !wasSelected.current) return;
    // Waits with a timer rather than an animation delay: a delayed animation would take over
    // the values straight away and cut short the jump of the card that was just tapped.
    const t = window.setTimeout(
      () =>
        // Unpicked while it waited (say, "clear"): stay put, or it would land at the picked size.
        wasSelected.current &&
        animate(
          scope.current,
          { y: [0, -14, 0], scale: [1.05, 1.16, 1.05], rotate: [0, 4, 0] },
          { duration: 0.38, ease: 'easeOut' },
        ),
      450 + waveIndex * 100,
    );
    return () => window.clearTimeout(t);
  }, [wave]);

  // Already picked when it first appears: just sit at the picked size.
  useEffect(() => {
    if (selected) animate(scope.current, { scale: 1.05 }, { duration: 0 });
  }, []);

  return (
    // Bounces up into place the first time it scrolls into view (so a board opened on another
    // tab still gets its entrance when you switch to it), in a quick cascade with the others.
    <motion.div
      className="flex"
      initial={fewer ? false : { opacity: 0, y: 28, scale: 0.4 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0 }}
      transition={{ type: 'spring', stiffness: 520, damping: 13, delay: Math.min(order, 16) * 0.04 }}
    >
      <div ref={scope} className={`relative flex w-full ${selected ? 'z-[1]' : ''}`}>
        <button
          data-testid={`board-${card.id}`}
          aria-pressed={selected}
          aria-label={label}
          onClick={() => {
            // Tapping the card that's already picked still gets a jump, so every tap answers back.
            if (selected) jump();
            onPick();
          }}
          className={`press relative flex min-h-16 w-full flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 text-center short:min-h-14 short:py-1.5 ${
            selected
              ? 'border-accent bg-accent/15 shadow-[0_0_18px_-4px_var(--color-accent)] ring-1 ring-accent'
              : dim
                ? 'border-line/50 bg-panel-2/50 hover:border-muted'
                : 'border-line bg-panel-2 hover:border-muted'
          }`}
        >
          <LastCardGlow on={last && !out && !selected} />
          {selected && (
            <motion.span
              // Stamps on from nothing, overshooting to well past full size before it settles.
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 9, delay: 0.12 }}
              className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border-2 border-panel bg-accent text-[11px] font-black text-accent-ink"
              aria-hidden
            >
              ✓
            </motion.span>
          )}
          {/* Ruled out: the face gets squashed flat, tips over and greys, then stays small, dim and
              a little crooked. Brought back, it springs upright with some overshoot, glad to be back. */}
          <motion.span
            className="flex flex-col items-center gap-1"
            initial={false}
            animate={
              dim
                ? { opacity: [1, 0.8, 0.4], scaleX: [1, 1.25, 0.86, 0.92], scaleY: [1, 0.55, 0.98, 0.92], rotate: [0, -10, -1, -4] }
                : { opacity: 1, scaleX: 1, scaleY: 1, rotate: 0 }
            }
            transition={dim ? { duration: 0.5, ease: 'easeOut' } : { type: 'spring', stiffness: 500, damping: 12 }}
          >
            <Hop count={hops} active={!out}>
              <motion.span
                className={`inline-block text-2xl leading-none ${dim ? 'grayscale' : ''}`}
                aria-hidden
                initial={false}
                animate={selected ? { scale: [1, 1.3, 1], rotate: [0, -8, 0] } : { scale: 1, rotate: 0 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              >
                {card.emoji}
              </motion.span>
            </Hop>
            <StrikeName name={card.name} struck={out} />
            {tag && <span className="font-mono text-[9px] text-muted">{tag}</span>}
          </motion.span>
        </button>
        {/* While picked, a ring keeps pulsing out from the card's edge (scale and fade only). */}
        {selected && !fewer && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-lg ring-2 ring-accent"
            initial={{ scale: 1, opacity: 0.7 }}
            animate={{ scale: 1.14, opacity: 0 }}
            transition={{ duration: 1.3, ease: 'easeOut', repeat: Infinity, repeatDelay: 0.2, delay: 0.5 }}
          />
        )}
        {burst > 0 && <Sparkles key={burst} />}
        {poofs > 0 && <Poof key={`poof-${poofs}`} />}
        {confetti > 0 && <Confetti key={`confetti-${confetti}`} />}
      </div>
    </motion.div>
  );
}
