'use client';

import { motion } from 'motion/react';

type Tone = 'accent' | 'ok';

const TONES: Record<Tone, string> = {
  accent: 'bg-accent text-accent-ink',
  ok: 'bg-ok text-bg',
};

/**
 * A chunky tilted card, like a sticker slapped on the case file: a thick edge, a hard
 * shadow, and a deep squish when pressed (the `press` squash stacks with the tilt).
 */
export function StickerCard({
  icon,
  title,
  sub,
  tone,
  tilt,
  delay = 0,
  onClick,
  disabled = false,
}: {
  icon: string;
  title: string;
  sub: string;
  tone: Tone;
  tilt: number;
  /** Entrance delay; 0 means it is simply there, with no entrance. */
  delay?: number;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    // The wrapper springs in on mount and holds the tilt; the button inside only squishes, so it
    // never moves on its own once it has landed.
    <motion.div
      className="flex w-full min-w-0"
      style={{ rotate: `${tilt}deg` }}
      initial={delay ? { opacity: 0, y: 26, scale: 0.7 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 13, delay, opacity: { duration: 0.15, delay } }}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`press flex min-h-16 w-full items-center gap-2.5 rounded-2xl border-[3px] border-ink/90 py-2.5 pr-3 pl-3 sm:gap-3 sm:pr-5 text-left shadow-[4px_5px_0_rgb(0_0_0/0.7)] hover:brightness-110 disabled:opacity-60 ${TONES[tone]}`}
      >
        <span aria-hidden className="shrink-0 text-2xl leading-none sm:text-3xl">
          {icon}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-base leading-tight font-black tracking-tight sm:text-lg">{title}</span>
          <span className="text-xs leading-tight font-semibold opacity-80 sm:text-sm">{sub}</span>
        </span>
      </button>
    </motion.div>
  );
}
