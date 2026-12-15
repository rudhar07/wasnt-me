'use client';

import type { Card } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { haptic } from '@/lib/haptics';
import { useFewerAnimations } from '@/lib/motionPref';
import { EvidenceArt, tiltFor, type ArtKind } from '../evidence/EvidenceArt';

/** Held this long (ms) without moving, a press opens the close-up. */
const HOLD_MS = 450;
/** Moved further than this (px) and it's a scroll, not a hold. */
const SLOP = 10;

/**
 * A long press on a card: after HOLD_MS the close-up opens and stays while the finger is down;
 * letting go closes it. The click that follows that release is swallowed (consumeClick), so a
 * hold never picks the card, while a normal tap picks it exactly as before.
 */
export function useLongPress() {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swallow = useRef(false);

  const cancel = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  };
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => cancel, []);

  // Let go anywhere (or the browser takes the touch for a scroll): the close-up goes away.
  useEffect(() => {
    if (!open) return;
    const up = () => {
      setOpen(false);
      // If no click follows the release after all, don't let the swallow eat the next real tap.
      window.setTimeout(() => (swallow.current = false), 400);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [open]);

  const handlers = {
    onPointerDown: (e: ReactPointerEvent) => {
      // Ctrl+click is a Mac's right-click: it crosses the card out, so it must not start a hold here
      // (a hold under way swallows the menu event the cross-out hangs on).
      if (e.button !== 0 || e.ctrlKey) return;
      swallow.current = false;
      cancel();
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        timer.current = null;
        swallow.current = true;
        setOpen(true);
        haptic('tap');
      }, HOLD_MS);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const s = start.current;
      if (s && timer.current !== null && Math.hypot(e.clientX - s.x, e.clientY - s.y) > SLOP) cancel();
    },
    onPointerUp: () => cancel(),
    onPointerLeave: () => {
      if (timer.current !== null) cancel();
    },
    onPointerCancel: () => cancel(),
    // A long press on a phone would otherwise bring up the browser's own menu.
    onContextMenu: (e: React.MouseEvent) => {
      if (swallow.current || timer.current !== null) e.preventDefault();
    },
  };

  return {
    open,
    close,
    handlers,
    /** True (once) when the click being handled is the release of a long press. */
    consumeClick: () => {
      if (!swallow.current) return false;
      swallow.current = false;
      return true;
    },
  };
}

/** The close-up: the card big in the middle of a dimmed screen, with its full name and the case's phrase. */
export function CardZoom({
  open,
  onClose,
  card,
  kind,
  exhibit,
  category,
  out,
}: {
  open: boolean;
  onClose: () => void;
  card: Card;
  kind: ArtKind;
  exhibit: string;
  /** Its row's name (Who, Where, ...), shown above the card. */
  category: string;
  out: boolean;
}) {
  const fewer = useFewerAnimations();
  if (typeof document === 'undefined') return null;
  const tilt = tiltFor(card.id);
  const phrase = card.phrase.toLowerCase() === card.name.toLowerCase() ? null : card.phrase;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="zoom"
          aria-hidden
          data-testid="card-zoom"
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-5 bg-black/70 px-6 select-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: fewer ? 0 : 0.14 }}
          onClick={onClose}
        >
          <span className="font-mono text-xs tracking-[0.2em] text-muted uppercase">{category}</span>
          <motion.div
            // A big screen gets a bigger close-up: never smaller than the board's own cards there.
            className="w-[min(68vw,max(17rem,36vh))] short:w-[min(42vh,12rem)]"
            initial={fewer ? false : { scale: 0.6, rotate: tilt * 3, y: 20 }}
            animate={{ scale: 1, rotate: tilt, y: 0 }}
            exit={fewer ? undefined : { scale: 0.85, opacity: 0, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', stiffness: 520, damping: 26 }}
          >
            <EvidenceArt
              size="zoom"
              fixing="tape"
              card={card}
              kind={kind}
              exhibit={exhibit}
              dim={out}
              caption={card.name}
              note={
                phrase && (
                  <span className="font-hand block px-2 pb-1 text-center text-xl leading-tight text-muted @[26rem]/face:text-3xl @[36rem]/face:text-4xl">…{phrase}</span>
                )
              }
            />
          </motion.div>
          {out && <span className="font-hand text-xl font-bold text-accent-text">Ruled out</span>}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
