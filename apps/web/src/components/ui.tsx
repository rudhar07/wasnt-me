'use client';

import { useTurnClock } from './turn/useTurnClock';
import type { Avatar as AvatarData, Card } from '@wasnt-me/engine';
import { AnimatePresence, animate, motion, useMotionValue, type TargetAndTransition, type Transition } from 'motion/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import type { Toast } from '@/lib/useRoom';
import { Alibi } from './Mascot';
import { CardIcon } from '@/lib/cardIcons';
import { Ink, type InkName } from './icons/Ink';
import { AvatarGlyph, avatarTint } from './avatar/AvatarGlyph';

export function AvatarBadge({ avatar, size = 'md', dim = false }: { avatar: AvatarData; size?: 'sm' | 'md' | 'lg'; dim?: boolean }) {
  const px = size === 'sm' ? 'size-7' : size === 'lg' ? 'size-14' : 'size-10';
  const glyph = size === 'sm' ? 'size-4' : size === 'lg' ? 'size-8' : 'size-6';
  const tint = avatarTint(avatar.color);
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${px} ${dim ? 'opacity-40 grayscale' : ''}`}
      style={{ background: `${tint}26`, boxShadow: `inset 0 0 0 2px ${tint}`, color: tint }}
    >
      <AvatarGlyph emoji={avatar.emoji} glyph={avatar.glyph} className={glyph} />
    </span>
  );
}

export function CardFace({ card, compact = false }: { card: Card; compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <CardIcon cardId={card.id} size={compact ? 18 : 24} className="shrink-0" />
      <span className={`min-w-0 leading-tight ${compact ? 'text-xs' : 'text-sm'} font-medium`}>{card.name}</span>
    </span>
  );
}

/** Seconds left until a server deadline, ticking locally. */
export { Modal, focusActionArea, isTopDialog, trapTab } from './modal';

export function useCountdown(deadline: number | null, clockOffset: number): number | null {
  // On the game screen's one shared tick, so a dialog's clock never reads a different second
  // from the top bar and the turn note.
  return useTurnClock(deadline, clockOffset);
}

/** The coloured tape holding each note down, by tone. */
const TOAST_TONE = {
  info: 'border-l-line',
  good: 'border-l-ok',
  warn: 'border-l-warn',
  error: 'border-l-bad',
} as const;
const TOAST_ICON = { info: 'info', good: 'check', warn: 'warning', error: 'noDisprove' } as const satisfies Record<string, InkName>;

export function Toasts({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const stack = toasts.map((t) => t.id).join(',');
  // Bumped when a leaving note is finally gone, which is when the ones below it move up.
  const [gone, setGone] = useState(0);
  useSlideUp(box, `${stack}/${gone}`);
  return (
    <div
      ref={box}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-4"
    >
      <AnimatePresence initial={false} onExitComplete={() => setGone((n) => n + 1)}>
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
        ))}
      </AnimatePresence>
    </div>
  );
}

/**
 * When a note leaves, the ones below it slide up into its place: each note's spot is read once
 * when the stack changes and the move is played as a compositor animation, instead of motion's
 * layout tracking measuring the notes. Fewer animations: they just move.
 */
function useSlideUp(box: React.RefObject<HTMLDivElement | null>, key: string) {
  const fewer = useFewerAnimations();
  const tops = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    for (const el of Array.from(box.current?.children ?? []) as HTMLElement[]) {
      const id = el.dataset.toast;
      if (!id) continue;
      // offsetTop ignores the note's own arrival transform, so only a real move counts.
      const top = el.offsetTop;
      next.set(id, top);
      const was = tops.current.get(id);
      if (!fewer && was !== undefined && was !== top && el.animate) {
        el.animate([{ translate: `0 ${was - top}px` }, { translate: '0 0' }], { duration: 350, easing: 'cubic-bezier(0.3, 1.35, 0.5, 1)' });
      }
    }
    tops.current = next;
  }, [box, key, fewer]);
}

/**
 * A little extra on arrival so the tone reads before the words do: errors give a short
 * "nope" shake, good news a small bounce, everything else just settles in.
 */
const TOAST_FLOURISH: Record<Toast['tone'], { animate: TargetAndTransition; transition: Transition }> = {
  info: { animate: { scale: 1 }, transition: {} },
  warn: { animate: { scale: 1 }, transition: {} },
  good: {
    animate: { scale: [0.6, 1.15, 0.95, 1], rotate: [0, -3, 2, 0] },
    transition: { scale: { duration: 0.5, times: [0, 0.5, 0.8, 1], ease: 'easeOut' }, rotate: { duration: 0.5, ease: 'easeOut' } },
  },
  error: {
    animate: { scale: 1, x: [0, -12, 12, -8, 8, -3, 0] },
    transition: { x: { duration: 0.45, delay: 0.15, ease: 'easeInOut' } },
  },
};

/** How far (px) or how fast (px/s) a sideways swipe has to go to throw a toast away. */
const SWIPE_DISTANCE = 80;
const SWIPE_SPEED = 500;

function ToastItem({ toast: t, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const x = useMotionValue(0);
  // A swipe ends with a pointerup on the button, which would also count as a tap.
  const dragged = useRef(false);
  return (
    <motion.div
      data-toast={t.id}
      // Drops in from above small and springs past full size; leaves with a quick shrink.
      initial={{ opacity: 0, y: -60, scale: 0.6 }}
      animate={{ opacity: 1, y: 0, ...TOAST_FLOURISH[t.tone].animate }}
      exit={{ opacity: 0, scale: 0.7, y: -16, transition: { duration: 0.15, ease: 'easeIn' } }}
      transition={{ type: 'spring', bounce: 0.55, duration: 0.5, opacity: { duration: 0.12 }, ...TOAST_FLOURISH[t.tone].transition }}
      // A drop shadow on the wrapper, since the note's torn edge clips its own shadow.
      className="flex w-full max-w-sm drop-shadow-[0_6px_8px_rgb(40_25_10/0.35)]"
    >
      <motion.button
        style={{ x }}
        drag="x"
        dragMomentum={false}
        whileTap={{ scale: 0.97 }}
        onPointerDown={() => (dragged.current = false)}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={(_, info) => {
          const far = Math.abs(info.offset.x) > SWIPE_DISTANCE || Math.abs(info.velocity.x) > SWIPE_SPEED;
          if (!far) {
            void animate(x, 0, { type: 'spring', bounce: 0.4, duration: 0.35 });
            return;
          }
          const dir = Math.sign(info.offset.x || info.velocity.x) || 1;
          void animate(x, dir * 420, { duration: 0.15, ease: 'easeIn' }).then(() => onDismiss(t.id));
        }}
        onClick={() => {
          if (!dragged.current) onDismiss(t.id);
        }}
        className={`torn ruled pointer-events-auto flex min-h-11 w-full -rotate-1 touch-pan-y items-center gap-2 border-l-[6px] px-3 pt-3 pb-2 text-left text-sm text-ink ${TOAST_TONE[t.tone]}`}
      >
        <Ink name={TOAST_ICON[t.tone]} size={16} />
        <span>{t.message}</span>
      </motion.button>
    </motion.div>
  );
}
