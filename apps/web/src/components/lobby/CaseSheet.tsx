'use client';

import { activeCategories, type Case, type Settings } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { caseTagline } from './caseBlurb';
import { CardIcon } from '@/lib/cardIcons';

/**
 * The cover sheet of the open case folder: who assigned it, a small evidence photo of the
 * case's cards, the title typed big, its one-line story, and what's under investigation.
 * Picking another case slides the new sheet in at once while the old one fades out over it, and
 * the form under it glides to its new place instead of jumping when the new case is taller or
 * shorter.
 */
export function CaseSheet({
  c,
  settings,
  assignedBy,
  children,
}: {
  c: Case;
  settings: Pick<Settings, 'includeOptional'>;
  assignedBy: string;
  /** The form under the cover details (the host's settings). */
  children?: React.ReactNode;
}) {
  const fewer = useFewerAnimations();
  const icons = c.categories.slice(0, 4).map((cat) => cat.cards[0]?.id ?? '');
  const labels = activeCategories(c, settings).map((cat) => cat.label);
  // The cover's height, followed as it changes: eased when the case was just swapped, at once
  // otherwise (a window resize, the fonts arriving).
  const inner = useRef<HTMLDivElement>(null);
  const swappedAt = useRef(-1e9);
  const firstId = useRef(c.id);
  const [box, setBox] = useState<{ h: number | 'auto'; ease: boolean }>({ h: 'auto', ease: false });
  useLayoutEffect(() => {
    if (c.id !== firstId.current) swappedAt.current = performance.now();
  }, [c.id]);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const fit = () => setBox({ h: el.offsetHeight, ease: performance.now() - swappedAt.current < 500 });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <section aria-label="Picked case" className="paper relative px-4 pt-4 pb-3 sm:px-5" style={{ rotate: '-0.6deg' }}>
      <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-line pb-2 font-mono text-[11px] tracking-widest text-muted uppercase">
        <span>Case file</span>
        <span className="truncate pr-[0.2em] normal-case">
          assigned by <span className="font-hand text-base tracking-normal text-pen">{assignedBy}</span>
        </span>
      </div>
      {/* Clipped top and bottom only (not the sides), so the tilted photo's corners still show. */}
      <motion.div
        initial={false}
        animate={{ height: box.h }}
        transition={box.ease && !fewer ? { duration: 0.2, ease: 'easeOut' } : { duration: 0 }}
        style={{ overflowY: 'clip' }}
      >
      <div ref={inner} className="relative">
      {/* popLayout: the new case is there straight away (no waiting for the old one to leave),
          the old one lifts out of the flow and fades over it. */}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={c.id}
          className="flex items-start gap-3 pt-3 pb-2 min-[380px]:gap-4"
          initial={fewer ? { opacity: 0 } : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0, transition: { duration: fewer ? 0.1 : 0.18, ease: 'easeOut' } }}
          exit={fewer ? { opacity: 0, transition: { duration: 0.06 } } : { opacity: 0, x: -16, transition: { duration: 0.12, ease: 'easeIn' } }}
        >
          {/* A small evidence photo, taped on: the case's cards laid out under a flash. */}
          <span aria-hidden className="polaroid relative w-20 shrink-0 p-1.5 pb-4 min-[380px]:w-24" style={{ rotate: '-4deg' }}>
            <span className="tape absolute -top-2 left-1/2 h-4 w-12 -translate-x-1/2 -rotate-3" />
            <span className="grid aspect-square grid-cols-2 place-items-center bg-photo p-1 text-xl leading-none min-[380px]:text-2xl">
              {icons.map((id, i) => (
                <span key={i} className="text-paper/90" style={{ rotate: `${(i % 2 ? 1 : -1) * (5 + i * 2)}deg` }}>
                  <CardIcon cardId={id} size="1em" />
                </span>
              ))}
            </span>
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-2xl leading-[1.05] tracking-wide uppercase [overflow-wrap:anywhere] min-[380px]:text-3xl">{c.title}</h1>
            <p className="mt-1 text-sm leading-snug text-muted">{caseTagline(c)}</p>
            <p className="mt-2 font-mono text-xs text-ink">
              <span className="text-muted">FIND: </span>
              {labels.join(' · ')}
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
      </div>
      </motion.div>
      {children}
    </section>
  );
}
