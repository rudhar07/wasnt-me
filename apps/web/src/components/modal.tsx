'use client';

// The dialog shell every overlay uses, plus its focus helpers. Kept apart from ui.tsx so pages
// that only need a dialog (the landing page's rules and feedback) don't pull in the card icons.
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function Modal({
  open,
  title,
  children,
  onClose,
  labelledBy,
  wide = false,
}: {
  open: boolean;
  title?: React.ReactNode;
  children: React.ReactNode;
  onClose?: () => void;
  labelledBy?: string;
  /** Room for a two-column layout on a laptop (the Accuse pick), instead of the usual narrow sheet. */
  wide?: boolean;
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
    let stopHolding: (() => void) | undefined;
    // Respect a child's autoFocus; otherwise focus the dialog itself.
    // preventScroll: the dialog floats over the page, so focusing it must never scroll what's
    // behind (in phone landscape that pushed the game's header and timer off screen).
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });
    // A child's autoFocus scrolls a tall sheet to its button (Accuse's Next sits below the fold on a
    // phone), so it opened on its last line with the title and the stakes out of sight. On a touch
    // screen open it at the top: nobody is tabbing there, and the button is still focused for a
    // screen reader.
    else if (ref.current && window.matchMedia('(pointer: coarse)').matches) stopHolding = holdAtTop(ref.current);
    const onKey = (e: KeyboardEvent) => {
      // With two dialogs open, only the one on top handles keys.
      if (!ref.current || !isTopDialog(ref.current)) return;
      if (e.key === 'Escape') closeRef.current?.();
      else if (e.key === 'Tab') trapTab(e, ref.current);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      stopHolding?.();
      window.removeEventListener('keydown', onKey);
      // Put focus back where it was when the dialog opened, or into a dialog still open.
      // Another dialog still on screen (one that opened as this one closed, or one underneath)
      // keeps focus: never hand it back to the page behind a modal dialog. A dialog that opened
      // as this one closed keeps the focus its autoFocus gave it.
      const top = topDialog();
      if (top && top !== ref.current) {
        if (top.contains(document.activeElement)) return;
        (opener?.isConnected && top.contains(opener) ? opener : top).focus({ preventScroll: true });
        return;
      }
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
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
        <ModalLayer key="modal" panelRef={ref} title={title} onClose={onClose} labelledBy={labelledBy} wide={wide}>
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
  wide,
}: {
  panelRef: React.RefObject<HTMLDivElement | null>;
  title?: React.ReactNode;
  children: React.ReactNode;
  onClose?: () => void;
  labelledBy?: string;
  wide?: boolean;
}) {
  // While it shrinks away it is no longer a dialog: it takes no taps or focus, and screen
  // readers and tests stop seeing it (so a new dialog opening at once is the only one).
  const present = useIsPresent();
  const [motionIn] = useState(panelMotion);
  // A sheet taller than the screen (a phone on its side) scrolls: say so at its bottom edge, or
  // its main button sits unseen below the fold.
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const check = () => setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 12);
    check();
    el.addEventListener('scroll', check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    for (const c of el.children) ro.observe(c);
    return () => {
      el.removeEventListener('scroll', check);
      ro.disconnect();
    };
  }, [panelRef]);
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
        className={`paper max-h-[92dvh] w-full ${wide ? 'max-w-lg sm:max-w-xl lg:max-w-3xl' : 'max-w-lg'} origin-bottom overflow-y-auto rounded-b-none border-t-[6px] border-manila-dark-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-ink outline-none max-sm:shadow-[0_80px_0_0_var(--color-panel),0_-10px_30px_-6px_rgb(0_0_0/0.4)] sm:origin-center sm:rounded-lg sm:p-5 sm:shadow-[0_2px_3px_rgb(0_0_0/0.2),0_28px_60px_-12px_rgb(0_0_0/0.55)]`}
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
        {more && (
          <div aria-hidden className="pointer-events-none sticky bottom-0 h-0">
            <div className="absolute inset-x-0 -bottom-[max(1rem,env(safe-area-inset-bottom))] flex h-16 items-end justify-center bg-gradient-to-t from-panel from-40% via-panel/85 to-transparent pb-2 sm:-bottom-5">
              <span className="font-mono text-[10px] tracking-widest text-muted uppercase">More below ↓</span>
            </div>
          </div>
        )}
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
 * Start a sheet at its top and keep it there while it opens. iPhones scroll to a focused button a
 * moment after it gets focus, not at once, so a sheet put back to the top just the once still
 * slid down to its last line. The player's own first touch, wheel or key ends it.
 */
function holdAtTop(el: HTMLElement): () => void {
  const top = () => {
    if (el.scrollTop !== 0) el.scrollTop = 0;
  };
  top();
  const inputs = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;
  const stop = () => {
    window.clearTimeout(timer);
    el.removeEventListener('scroll', top);
    for (const type of inputs) window.removeEventListener(type, stop, true);
  };
  const timer = window.setTimeout(stop, 1000);
  el.addEventListener('scroll', top);
  for (const type of inputs) window.addEventListener(type, stop, { capture: true, passive: true });
  return stop;
}

/**
 * Put focus somewhere sensible after the control that had it disappeared (e.g. the
 * action bar swapped "Make theory" for a note): the first visible fallback target.
 */
export function focusActionArea(): void {
  const targets = document.querySelectorAll<HTMLElement>(
    // Not a greyed-out button either (data-off: Make theory with rows still to pick), though it can take focus.
    '[data-focus-fallback], [data-testid="action-bar"] button:not([disabled], [data-off]), [data-testid="action-note"]',
  );
  const visible = Array.from(targets).find((el) => el.getClientRects().length > 0);
  visible?.focus({ preventScroll: true });
}

function topDialog(): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]');
  return all[all.length - 1] ?? null;
}

/** A modal dialog is open: Escape and the like are its to handle. */
export function anyDialogOpen(): boolean {
  return topDialog() !== null;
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
