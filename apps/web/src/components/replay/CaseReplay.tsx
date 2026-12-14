'use client';

import type { CardId, HindsightResult, PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { buildReplay, stepText } from '@/lib/replay';
import { Ink } from '../icons/Ink';
import { isTopDialog, Modal } from '../ui';
import { HandsSummary } from './HandsSummary';
import { StepCard } from './StepCard';

/** How far a finger has to travel sideways to turn the page. */
const SWIPE_PX = 48;

/**
 * "How it was solved": the whole case, one step at a time, now that every secret is out. Prev and
 * Next (or the arrow keys, or a swipe on a phone) leaf through the case file; the row on top shows
 * every hand and the answer, lighting up the cards the step on screen is about.
 */
export function CaseReplay({
  open,
  onClose,
  game,
  hindsight,
}: {
  open: boolean;
  onClose: () => void;
  game: PlayerView;
  hindsight: readonly HindsightResult[] | null;
}) {
  const replay = useMemo(() => buildReplay(game, hindsight), [game, hindsight]);
  const meId = game.me?.id ?? null;
  const [at, setAt] = useState(0);
  // Which way the page turned, so the new card slides in from that side.
  const [dir, setDir] = useState<1 | -1>(1);
  const fewer = useFewerAnimations();
  const total = replay.steps.length;
  const index = Math.min(at, total - 1);
  const step = replay.steps[index]!;
  const text = stepText(game, step, meId, replay.holders);
  // The first step where anyone could have proven it (Hindsight), to jump straight to.
  const firstSolvable = replay.steps.findIndex((s) => s.solvable.length > 0);

  const go = (to: number) => {
    const next = Math.max(0, Math.min(total - 1, to));
    if (next === index) return;
    setDir(next > index ? 1 : -1);
    setAt(next);
  };
  const goRef = useRef(go);
  goRef.current = go;
  const indexRef = useRef(index);
  indexRef.current = index;

  // Laptops: the arrow keys leaf through it (Home/End jump to the deal and the verdict), but only
  // while this is the top dialog and focus isn't in something that uses the arrows itself.
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const dialog = bodyRef.current?.closest<HTMLElement>('[role="dialog"]');
      if (!dialog || !isTopDialog(dialog) || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const i = indexRef.current;
      if (e.key === 'ArrowRight') goRef.current(i + 1);
      else if (e.key === 'ArrowLeft') goRef.current(i - 1);
      else if (e.key === 'Home') goRef.current(0);
      else if (e.key === 'End') goRef.current(Number.MAX_SAFE_INTEGER);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Phones: a sideways swipe on the card turns the page; an up-and-down one still scrolls.
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    go(dx < 0 ? index + 1 : index - 1);
  };

  // The cards the step on screen names, lit up in the "who held what" row.
  const named = useMemo(() => {
    const ids = new Set<CardId>();
    const add = (s: Record<string, string>) => Object.values(s).forEach((id) => ids.add(id));
    if (step.kind === 'theory') add(step.theory);
    else if (step.kind === 'accusation') add(step.accusation);
    else if (step.kind === 'end') add(step.answer);
    else if (step.kind === 'left') step.cards.forEach((id) => ids.add(id));
    else if (step.kind === 'open') step.faceUp.forEach((id) => ids.add(id));
    return ids;
  }, [step]);

  const slide = fewer ? 0 : 40;
  return (
    <Modal open={open} onClose={onClose} title="How it was solved" labelledBy="case-replay-title" wide>
      <div ref={bodyRef} className="flex flex-col gap-4" data-testid="case-replay">
        <HandsSummary game={game} replay={replay} named={named} />

        <div
          // A steady height, so Prev and Next stay under your thumb from one step to the next.
          className="relative grid min-h-[min(27rem,52dvh)] grid-cols-[minmax(0,1fr)] [touch-action:pan-y] *:min-h-0 *:min-w-0"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (start.current = null)}
          // Announces the new step as you leaf through, the whole card as one message.
          aria-live="polite"
          aria-atomic="true"
          role="group"
          aria-roledescription="step"
          aria-label={`Step ${index + 1} of ${total}`}
        >
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={index}
              custom={dir}
              initial={{ opacity: 0, x: dir * slide, rotate: fewer ? 0 : dir * 1.2 }}
              animate={{ opacity: 1, x: 0, rotate: index % 2 ? 0.4 : -0.4 }}
              exit={{ opacity: 0, x: -dir * slide, transition: { duration: fewer ? 0 : 0.12 } }}
              transition={fewer ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
            >
              <StepCard game={game} replay={replay} step={step} text={text} />
            </motion.div>
          </AnimatePresence>
        </div>

        <nav className="flex items-center justify-between gap-2" aria-label="Case replay">
          <button className="btn-ghost min-w-11 px-3" onClick={() => go(index - 1)} disabled={index === 0} data-testid="replay-prev">
            <span aria-hidden>←</span> Prev
          </button>
          <p className="min-w-0 text-center font-mono text-xs tracking-widest text-muted uppercase tabular-nums" data-testid="replay-counter">
            Step {index + 1} / {total}
          </p>
          <button className="btn-primary min-w-11 px-4" onClick={() => go(index + 1)} disabled={index === total - 1} data-testid="replay-next">
            Next <span aria-hidden>→</span>
          </button>
        </nav>

        {(firstSolvable > 0 || index !== total - 1) && (
          <div className="flex flex-wrap justify-center gap-2">
            {firstSolvable > 0 && (
              <button className="btn-ghost px-3 text-xs" onClick={() => go(firstSolvable)} data-testid="replay-jump-solvable">
                <Ink name="lightning" size={16} />
                First moment anyone could prove it
              </button>
            )}
            {index !== total - 1 && (
              <button className="btn-ghost px-3 text-xs" onClick={() => go(total - 1)}>
                <Ink name="solved" size={16} />
                Skip to the verdict
              </button>
            )}
          </div>
        )}
        <p className="hidden text-center font-mono text-[11px] text-muted [@media(pointer:fine)]:block">← → to leaf through · Home / End</p>
        <p className="text-center font-mono text-[11px] text-muted [@media(pointer:fine)]:hidden">Swipe the card to leaf through</p>
      </div>
    </Modal>
  );
}
