'use client';

import type { Avatar as AvatarData, Card } from '@wasnt-me/engine';
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, type TargetAndTransition, type Transition } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Toast } from '@/lib/useRoom';
import { Alibi } from './Mascot';
import { LoadingDots, splitEllipsis } from './screens/LoadingDots';
import { CardIcon } from '@/lib/cardIcons';
import { Ink, type InkName } from './icons/Ink';

export function AvatarBadge({ avatar, size = 'md', dim = false }: { avatar: AvatarData; size?: 'sm' | 'md' | 'lg'; dim?: boolean }) {
  const px = size === 'sm' ? 'size-7 text-base' : size === 'lg' ? 'size-14 text-3xl' : 'size-10 text-xl';
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${px} ${dim ? 'opacity-40 grayscale' : ''}`}
      style={{ background: `${avatar.color}26`, boxShadow: `inset 0 0 0 2px ${avatar.color}` }}
    >
      {avatar.emoji}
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
export function useCountdown(deadline: number | null, clockOffset: number): number | null {
  // The state only forces re-renders; the time is read fresh on every render, so a new
  // deadline never shows a stale, too-high value for the first tick.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (deadline === null) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 250);
    return () => window.clearInterval(id);
  }, [deadline]);
  if (deadline === null) return null;
  return Math.max(0, Math.ceil((deadline - (Date.now() + clockOffset)) / 1000));
}

export function Modal({
  open,
  title,
  children,
  onClose,
  labelledBy,
}: {
  open: boolean;
  title?: React.ReactNode;
  children: React.ReactNode;
  onClose?: () => void;
  labelledBy?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Callers pass a fresh onClose every render; keep it in a ref so a room update doesn't
  // re-run the effect and yank focus back to the dialog.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // Note what had focus as the dialog opens. This happens during render because a child's
  // autoFocus has already moved focus by the time effects run.
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current && typeof document !== 'undefined') {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  wasOpen.current = open;
  useEffect(() => {
    if (!open) return;
    const opener = openerRef.current;
    // Respect a child's autoFocus; otherwise focus the dialog itself.
    // preventScroll: the dialog floats over the page, so focusing it must never scroll what's
    // behind (in phone landscape that pushed the game's header and timer off screen).
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      // With two dialogs open, only the one on top handles keys.
      if (!ref.current || !isTopDialog(ref.current)) return;
      if (e.key === 'Escape') closeRef.current?.();
      else if (e.key === 'Tab') trapTab(e, ref.current);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      // Put focus back where it was when the dialog opened, or into a dialog still open.
      // A dialog that opened as this one closed keeps the focus its autoFocus gave it.
      const top = topDialog();
      if (top && top !== ref.current && top.contains(document.activeElement)) return;
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
      else if (topDialog()) topDialog()!.focus({ preventScroll: true });
      else focusActionArea();
    };
  }, [open]);
  // Stays mounted after closing just long enough for the exit to play.
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  if ((!open && !shown) || typeof document === 'undefined') return null;
  // Portaled to <body> so a blurred or scrolling ancestor (like the reveal) can't trap the
  // fixed overlay inside its own box.
  return createPortal(
    <AnimatePresence onExitComplete={() => setShown(false)}>
      {open && (
        <ModalLayer key="modal" panelRef={ref} title={title} onClose={onClose} labelledBy={labelledBy}>
          {children}
        </ModalLayer>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function ModalLayer({
  panelRef,
  title,
  children,
  onClose,
  labelledBy,
}: {
  panelRef: React.RefObject<HTMLDivElement | null>;
  title?: React.ReactNode;
  children: React.ReactNode;
  onClose?: () => void;
  labelledBy?: string;
}) {
  // While it shrinks away it is no longer a dialog: it takes no taps or focus, and screen
  // readers and tests stop seeing it (so a new dialog opening at once is the only one).
  const present = useIsPresent();
  const [motionIn] = useState(panelMotion);
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[rgb(28_20_12/0.62)] p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      aria-hidden={present ? undefined : true}
      inert={!present}
      style={present ? undefined : { pointerEvents: 'none' }}
    >
      <motion.div
        ref={panelRef}
        role={present ? 'dialog' : undefined}
        aria-modal={present ? 'true' : undefined}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        {...motionIn}
        className="paper max-h-[92dvh] w-full max-w-lg origin-bottom overflow-y-auto rounded-b-none border-t-[6px] border-manila-dark-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-ink outline-none max-sm:shadow-[0_80px_0_0_var(--color-panel),0_-10px_30px_-6px_rgb(0_0_0/0.4)] sm:origin-center sm:rounded-[4px] sm:p-5 sm:shadow-[0_2px_3px_rgb(0_0_0/0.2),0_28px_60px_-12px_rgb(0_0_0/0.55)]"
      >
        {(title || onClose) && (
          <div className="mb-3 flex items-start justify-between gap-3 border-b border-dashed border-line pb-2">
            <h2 id={present ? labelledBy : undefined} className="origin-left font-display text-xl leading-tight tracking-[0.03em] uppercase motion-safe:animate-pop-in">
              {title}
            </h2>
            {onClose && (
              <button className="btn-ghost -mt-1 -mr-1 min-w-11 px-3 motion-safe:animate-pop-in motion-safe:[animation-delay:0.12s]" onClick={onClose} aria-label="Close">
                ✕
              </button>
            )}
          </div>
        )}
        {/* The content springs up piece by piece just behind the title. */}
        <div className="stagger-in">{children}</div>
      </motion.div>
    </motion.div>
  );
}

/**
 * How a dialog panel arrives: on phones a sheet that springs up from the bottom edge and
 * overshoots (a panel-coloured shadow below it hides the gap as it bounces); on wider screens
 * a big pop from small with a springy overshoot. Either way it leaves quickly.
 */
function panelMotion() {
  const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches;
  return wide
    ? ({
        initial: { opacity: 0, scale: 0.6 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 0.75, transition: { duration: 0.14, ease: 'easeIn' } },
        transition: { type: 'spring', bounce: 0.5, duration: 0.5, opacity: { duration: 0.12 } },
      } as const)
    : ({
        initial: { y: '100%', scale: 0.9 },
        animate: { y: 0, scale: 1 },
        exit: { y: '100%', transition: { duration: 0.18, ease: 'easeIn' } },
        transition: { type: 'spring', bounce: 0.38, duration: 0.5 },
      } as const);
}

/**
 * Put focus somewhere sensible after the control that had it disappeared (e.g. the
 * action bar swapped "Make theory" for a note): the first visible fallback target.
 */
export function focusActionArea(): void {
  const targets = document.querySelectorAll<HTMLElement>(
    '[data-focus-fallback], [data-testid="action-bar"] button:not([disabled]), [data-testid="action-note"]',
  );
  const visible = Array.from(targets).find((el) => el.getClientRects().length > 0);
  visible?.focus({ preventScroll: true });
}

function topDialog(): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]');
  return all[all.length - 1] ?? null;
}

/** True if `el` is the last-rendered (so top-most) open modal dialog. */
export function isTopDialog(el: HTMLElement): boolean {
  return topDialog() === el;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keep Tab and Shift+Tab cycling inside `box` instead of escaping to the page behind it. */
export function trapTab(e: KeyboardEvent, box: HTMLElement): void {
  const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
  if (items.length === 0) {
    e.preventDefault();
    box.focus();
    return;
  }
  const first = items[0]!;
  const last = items.at(-1)!;
  const active = document.activeElement;
  const inside = box.contains(active);
  if (e.shiftKey && (!inside || active === first || active === box)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (!inside || active === last)) {
    e.preventDefault();
    first.focus();
  }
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
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-4">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
        ))}
      </AnimatePresence>
    </div>
  );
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
      layout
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

export function Splash({ text }: { text: string }) {
  const { base, dots } = splitEllipsis(text);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      {/* The wrapper scales so it doesn't fight the mascot's own CSS wiggle. */}
      <motion.div
        initial={{ opacity: 0, scale: 0.3, y: -40 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0.6, duration: 0.6, opacity: { duration: 0.15 } }}
      >
        {/* Pacing back and forth like a detective thinking it over, turning at each end. */}
        <motion.div
          animate={{ x: [-22, 22, 22, -22, -22] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut', times: [0, 0.42, 0.5, 0.92, 1] }}
        >
          <motion.div
            animate={{ scaleX: [1, 1, -1, -1, 1] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut', times: [0, 0.44, 0.5, 0.94, 1] }}
          >
            {/* A little hop on every step. */}
            <motion.div
              animate={{ y: [0, -10, 0], rotate: [-5, 5, -5] }}
              transition={{ duration: 0.4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Alibi size={84} animated title={null} />
            </motion.div>
          </motion.div>
          <motion.div
            aria-hidden
            className="mx-auto -mt-2 h-2 w-14 rounded-full bg-black/40 blur-[2px]"
            animate={{ scaleX: [1, 0.8, 1], opacity: [0.7, 0.45, 0.7] }}
            transition={{ duration: 0.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </motion.div>
      </motion.div>
      <motion.p
        className="font-mono text-sm text-muted"
        initial={{ opacity: 0, y: 20, scale: 0.8 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', bounce: 0.5, duration: 0.5, delay: 0.2, opacity: { duration: 0.15, delay: 0.2 } }}
      >
        {base}
        {dots && <LoadingDots />}
      </motion.p>
    </main>
  );
}
