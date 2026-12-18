'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { animate, AnimatePresence, motion, useDragControls, useMotionValue, type PanInfo } from 'motion/react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { describe, type EventLine } from '@/lib/events';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink } from '@/components/icons/Ink';
import { CardIcon } from '@/lib/cardIcons';
import { isTopDialog, trapTab } from '../ui';

/** The newest this many lines go in the drawer; the Log tab keeps the whole history. */
const SHOWN = 40;

const TONE: Record<EventLine['tone'], string> = {
  normal: '',
  // The cards are paper, so these tokens print in the paper inks (dark brown, green, red).
  muted: 'text-muted',
  good: 'text-ok',
  bad: 'text-bad',
  private: '',
};

/**
 * Phones: a manila LOG tab hangs from the top of the table. Pull it down (or tap it) and a file
 * drawer slides out with every event on its own ruled index card, newest in front; new ones drop
 * in on top. Flick it up, or let go above halfway, and it shuts. The Log tab is still there.
 */
export const LogDrawer = memo(LogDrawerImpl);

/**
 * Memoised: the drawer is draggable, and motion re-measures a draggable element (reading the
 * page's layout and scroll, mid-commit) every time it renders. It only needs to when the game or
 * its badge changes, not on every render of the game screen (each clock tick, banner, tab).
 */
function LogDrawerImpl({ game, unread = 0, onSeen }: { game: PlayerView; unread?: number; onSeen?: () => void }) {
  const fewer = useFewerAnimations();
  const drawer = useRef<HTMLDivElement>(null);
  const controls = useDragControls();
  const y = useMotionValue(-2000);
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  // Sliding back up after it was shut: still drawn until it's off the screen, but out of reach
  // (it vanished the moment it was shut, and the slide up played unseen).
  const [closing, setClosing] = useState(false);
  const dragged = useRef(false);
  const tabRef = useRef<HTMLButtonElement>(null);
  const shutRef = useRef<HTMLButtonElement>(null);
  const height = () => drawer.current?.offsetHeight ?? 400;

  // Closed, it waits just above the screen; follow the drawer's size as the window changes.
  useEffect(() => {
    const park = () => {
      if (!open && !dragging && !closing) y.set(-height());
    };
    park();
    window.addEventListener('resize', park);
    return () => window.removeEventListener('resize', park);
  }, [open, dragging, closing, y]);

  const settle = (to: boolean) => {
    // Back to the LOG tab on shutting, or Shut would drop focus to the page.
    if (!to && drawer.current?.contains(document.activeElement)) tabRef.current?.focus({ preventScroll: true });
    setOpen(to);
    if (to) onSeen?.();
    const target = to ? 0 : -height();
    setClosing(!to && !fewer);
    if (fewer) y.set(target);
    else animate(y, target, { type: 'spring', stiffness: 420, damping: 40, onComplete: () => !to && setClosing(false) });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // A dialog that opened over the drawer (a disprove request) handles its own keys.
      if (!drawer.current || !isTopDialog(drawer.current)) return;
      if (e.key === 'Escape') settle(false);
      else if (e.key === 'Tab' && drawer.current) trapTab(e, drawer.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The drawer is phones only (lg:hidden). Left open as the window widens past that (a tablet
  // turned on its side), it went on trapping Tab inside itself while hidden: the keyboard
  // reached nothing on the page until Escape. Shut it there.
  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia('(min-width: 64rem)');
    const onWide = () => {
      if (wide.matches) settle(false);
    };
    onWide();
    wide.addEventListener('change', onWide);
    return () => wide.removeEventListener('change', onWide);
  }, [open]);

  // Keyboard and screen reader users go into the drawer with it; left behind, focus sat on the
  // board under the dim.
  useEffect(() => {
    if (open) shutRef.current?.focus({ preventScroll: true });
  }, [open]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    setDragging(false);
    const h = height();
    // A flick decides on its own; otherwise it's where you let go.
    if (info.velocity.y < -400) settle(false);
    else if (info.velocity.y > 400) settle(true);
    else settle(y.get() > -h / 2);
  };

  const lines = useMemo(
    () =>
      game.log
        .map((e) => describe(game, e))
        .filter((l): l is EventLine => !!l)
        .slice(-SHOWN)
        .reverse(),
    [game],
  );
  const shown = open || dragging;
  const drawn = shown || closing;
  // Lines already there when the drawer opens just sit; ones that arrive while it's out drop in.
  // Kept with its game: log numbers start again in a rematch, so the last game's mark would hide them.
  const [seen, setSeen] = useState({ gameId: game.gameId, seq: 0 });
  const seenAt = seen.gameId === game.gameId ? seen.seq : 0;
  const lastSeq = game.log.at(-1)?.seq ?? 0;
  useEffect(() => {
    if (!shown) setSeen({ gameId: game.gameId, seq: lastSeq });
  }, [shown, lastSeq, game.gameId]);
  // Lines that drop in while it's out have been seen too: they mustn't come back as unread on shutting it.
  const seenRef = useRef(onSeen);
  seenRef.current = onSeen;
  useEffect(() => {
    if (open) seenRef.current?.();
  }, [open, game.log.length]);

  return (
    <>
      {/* The hanging LOG tab, at the top of the table. It scrolls away with the board rather than
          staying pinned, or it sat over the top-right card of every row scrolled under it; the Log
          tab in the bar above is always there. Not on a sideways phone: there it hid the
          notebook's Hide ruled-out button wherever it hung, and the Log tab is right above it. */}
      <div className="pointer-events-none relative z-[15] h-0 lg:hidden short:hidden">
        <button
          ref={tabRef}
          type="button"
          // The badge is drawn only: say the count in the name, or a screen reader never hears it.
          aria-label={unread > 0 ? `Open the incident drawer, ${unread} new` : 'Open the incident drawer'}
          aria-expanded={open}
          className="pointer-events-auto absolute right-3 top-0 flex h-11 touch-none items-end gap-1 rounded-b-md bg-manila-dark-2 px-3 pb-1.5 font-mono text-xs tracking-[0.2em] text-ink uppercase shadow-[0_4px_8px_rgba(0,0,0,0.25)] select-none"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            dragged.current = false;
            y.set(-height());
            controls.start(e);
          }}
          onClick={(e) => {
            // The click that ends a drag isn't a tap. A key press (no pointer, so no detail) always
            // is: a drag let go off the tab has no click, and left the next Enter ignored.
            const ended = dragged.current && e.detail > 0;
            dragged.current = false;
            if (ended) return;
            settle(true);
          }}
        >
          Log
          {unread > 0 && (
            <span aria-hidden className="ml-0.5 rounded-full bg-accent px-1.5 text-[10px] tracking-normal text-accent-ink">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      </div>

      {/* Tap the dimmed table to shut it. */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="dim"
            aria-hidden
            // touch-none here and on the drawer's header: a swipe there mustn't scroll the table behind.
            className="fixed inset-0 z-40 touch-none bg-black/40 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: fewer ? 0 : 0.15 }}
            onClick={() => settle(false)}
          />
        )}
      </AnimatePresence>

      <motion.div
        ref={drawer}
        role="dialog"
        aria-modal={open || undefined}
        aria-label="Incident drawer"
        aria-hidden={!shown}
        inert={!shown}
        data-testid="log-drawer"
        className={`fixed inset-x-0 top-0 z-40 flex h-[72dvh] flex-col rounded-b-xl bg-manila-dark text-ink shadow-[0_12px_30px_rgba(0,0,0,0.45)] lg:hidden ${drawn ? '' : 'invisible'}`}
        style={{ y }}
        drag="y"
        dragControls={controls}
        dragListener={false}
        dragConstraints={{ top: -2000, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.08 }}
        dragMomentum={false}
        onDragStart={() => {
          dragged.current = true;
          setDragging(true);
        }}
        onDragEnd={onDragEnd}
      >
        <div className="flex touch-none items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
          <h2 className="font-mono text-sm tracking-[0.25em] uppercase">Incident log</h2>
          <button ref={shutRef} type="button" className="press min-h-11 rounded-sm bg-paper text-paper-ink px-3 py-1 font-mono text-xs tracking-widest uppercase shadow-[0_2px_4px_rgba(0,0,0,0.25)]" onClick={() => settle(false)}>
            Shut
          </button>
        </div>
        {/* Focusable, so a keyboard can scroll it with the arrow keys (Tab stays inside the drawer). */}
        <ol tabIndex={0} aria-label="Incident log, newest first" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
          {drawn &&
            lines.map((l) =>
              l.icon === 'turn' ? (
                <li key={`${game.gameId}:${l.seq}`} className="px-2 pt-3 pb-1 font-mono text-[10px] tracking-widest text-ink/75 uppercase">
                  {l.text}
                </li>
              ) : (
                <motion.li
                  key={`${game.gameId}:${l.seq}`}
                  initial={fewer || l.seq <= seenAt ? false : { y: -40, opacity: 0, rotate: -3 }}
                  animate={{ y: 0, opacity: 1, rotate: l.seq % 2 ? 0.6 : -0.6 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                  className={`index-card ruled relative mt-1.5 flex gap-2 rounded-sm bg-paper text-paper-ink px-3 py-2 font-ui text-[13px] leading-relaxed shadow-[0_2px_4px_rgba(0,0,0,0.2)] ${TONE[l.tone]}`}
                >
                  <span aria-hidden className="flex w-5 shrink-0 justify-center pt-px">
                  {l.card ? <CardIcon cardId={l.card} size={15} /> : <Ink name={l.icon} size={15} />}
                </span>
                  <span>
                    {l.tone === 'private' && <span className="sr-only">Private: </span>}
                    {l.text}
                    {l.tone === 'private' && <span aria-hidden className="ml-1 inline-flex items-center gap-0.5 text-[10px] text-accent-text"><Ink name="lock" size={11} /> private</span>}
                  </span>
                </motion.li>
              ),
            )}
        </ol>
        {/* Pull handle along the bottom edge: flick it up to shut the drawer. */}
        <div
          aria-hidden
          className="flex h-8 shrink-0 cursor-grab touch-none items-center justify-center"
          onPointerDown={(e) => controls.start(e)}
        >
          <span className="h-1.5 w-16 rounded-full bg-ink/35" />
        </div>
      </motion.div>
    </>
  );
}
