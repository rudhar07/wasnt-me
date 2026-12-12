'use client';

import { findCard, getCase, type CardId, type PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { artFor, CardThumb } from '../evidence/EvidenceArt';

/** Up this far (px) and the handle counts as dragged, not tapped. */
const PULL = 18;

/**
 * Phones: a grab handle just above the action bar. Drag it up and your cards rise and fan out
 * like a held hand over the dimmed board, staying up while your finger does; slide sideways to
 * lift one higher; let go and they drop back. A tap pins them up until you tap outside (or
 * press Escape). The Hand tab still lists them; this is just a quicker look.
 */
export function HandPeek({ game, bottom, hidden }: { game: PlayerView; bottom: number | null; hidden?: boolean }) {
  const fewer = useFewerAnimations();
  const [mode, setMode] = useState<'closed' | 'held' | 'pinned'>('closed');
  const [lift, setLift] = useState<number | null>(null);
  const press = useRef<{ y: number; moved: boolean } | null>(null);
  // The click that follows a drag's release isn't a tap.
  const dragged = useRef(false);
  const fan = useRef<HTMLDivElement>(null);
  const ids = game.me?.hand ?? [];
  const open = mode !== 'closed';

  const close = () => {
    setMode('closed');
    setLift(null);
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  // A tab switch or the end of the game puts the cards down.
  useEffect(() => {
    if (hidden) close();
  }, [hidden]);

  /** The card under a finger at this x, from the fan's own slots. */
  const liftAt = (x: number) => {
    const el = fan.current;
    if (!el || !ids.length) return;
    const r = el.getBoundingClientRect();
    const i = Math.floor(((x - r.left) / r.width) * ids.length);
    setLift(Math.max(0, Math.min(ids.length - 1, i)));
  };

  if (!game.me || !ids.length || hidden || bottom === null) return null;
  const c = getCase(game.caseId);
  const mid = (ids.length - 1) / 2;
  const step = Math.min(46, 260 / Math.max(1, ids.length - 1));

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="peek"
            // touch-none: a finger sliding across the fan lifts cards; without it the browser
            // takes the slide as a scroll of the page behind (and cancels the pointer).
            className="fixed inset-0 z-40 touch-none overscroll-none lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: fewer ? 0 : 0.15 }}
            onPointerMove={(e) => liftAt(e.clientX)}
            onClick={(e) => {
              // A tap on a card lifts it; anywhere else puts the hand down.
              if (e.target instanceof Element && e.target.closest('[data-peek-card]')) return;
              close();
            }}
          >
            <div aria-hidden className="absolute inset-0 bg-black/55" />
            <div
              ref={fan}
              role="list"
              aria-label="Your hand"
              className="absolute left-1/2 h-48 -translate-x-1/2"
              style={{ bottom: bottom + 12, width: step * (ids.length - 1) + 104 }}
            >
              {ids.map((id: CardId, i) => {
                const card = findCard(c, id);
                const cat = c.categories.find((k) => k.cards.some((x) => x.id === id));
                const off = i - mid;
                const up = lift === i;
                return (
                  <motion.div
                    key={id}
                    role="listitem"
                    data-peek-card
                    onClick={() => setLift(i)}
                    className="polaroid absolute bottom-0 left-0 flex h-36 w-[104px] origin-bottom flex-col items-center justify-between rounded-sm bg-paper text-paper-ink p-2 pb-3 text-center shadow-[0_8px_18px_rgba(0,0,0,0.35)]"
                    style={{ zIndex: up ? 50 : i }}
                    initial={fewer ? false : { y: 160, x: mid * step, rotate: 0, opacity: 0 }}
                    animate={{
                      x: i * step,
                      y: Math.abs(off) * Math.abs(off) * 3 - (up ? 44 : 0),
                      rotate: off * 7,
                      scale: up ? 1.1 : 1,
                      opacity: 1,
                    }}
                    exit={fewer ? { opacity: 0 } : { y: 180, rotate: 0, opacity: 0, transition: { duration: 0.16 } }}
                    transition={fewer ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 30, delay: up || lift !== null ? 0 : Math.abs(off) * 0.02 }}
                  >
                    {card ? <CardThumb card={card} kind={artFor(cat?.id)} className="aspect-square w-full" /> : null}
                    <span className="font-mono text-[12px] leading-tight tracking-[-0.02em] uppercase">{card?.short ?? id}</span>
                    <span className="font-mono text-[10px] tracking-wider text-muted uppercase">{cat?.label}</span>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The grab handle: a paper tab poking up from behind the action bar. The tab you see is
          short so it hides little of the board; the button reaches a full finger's height by
          running on down over the bar's empty top edge. Not on a sideways phone: there the
          board is a strip barely taller than the tab, and the Hand tab is right above it. */}
      <button
        type="button"
        aria-label="Peek at your hand"
        aria-expanded={open}
        className="press fixed left-1/2 z-[31] flex h-11 w-28 -translate-x-1/2 touch-none justify-center select-none lg:hidden short:hidden"
        style={{ bottom: bottom - 18 }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragged.current = false;
          press.current = { y: e.clientY, moved: false };
        }}
        onPointerMove={(e) => {
          const p = press.current;
          if (!p) return;
          if (!p.moved && p.y - e.clientY > PULL) {
            p.moved = true;
            setMode('held');
          }
          if (p.moved) liftAt(e.clientX);
        }}
        onPointerUp={() => {
          const p = press.current;
          press.current = null;
          // Dragged up: the hand was only held while the finger was down.
          if (p?.moved) {
            dragged.current = true;
            close();
          }
        }}
        onPointerCancel={() => {
          if (press.current?.moved) close();
          press.current = null;
        }}
        onClick={() => {
          if (dragged.current) {
            dragged.current = false;
            return;
          }
          if (open) close();
          else setMode('pinned');
        }}
      >
        <span className="flex h-7 w-full items-start justify-center gap-1.5 rounded-t-lg bg-paper pt-1.5 font-mono text-[10px] tracking-widest text-[#4A3D2C] uppercase shadow-[0_-3px_8px_rgba(0,0,0,0.18)]">
          <span aria-hidden className="mt-0.5 h-1 w-6 rounded-full bg-[#9C8B6A]" />
          Hand
        </span>
      </button>
    </>
  );
}
