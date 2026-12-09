'use client';

import { useFewerAnimations } from '@/lib/motionPref';
import type { QuickCard } from './content';
import { RulesStyles } from './styles';

// Each icon tile leans a little its own way, like cards tossed on a table.
const TILTS = [-5, 4, -3];

/** The three picture cards: what you do, in order, each icon with a little loop of its own. */
export function QuickCards({ cards }: { cards: readonly QuickCard[] }) {
  const fewer = useFewerAnimations();
  return (
    <>
      <RulesStyles />
      <ol className="grid gap-2 sm:grid-cols-3" aria-label="How to play in three steps">
        {cards.map((c, i) => (
          <li
            key={c.text}
            className="wm-r-in flex items-center gap-3 rounded-xl border-2 border-line bg-panel-2/60 p-2.5 sm:flex-col sm:p-3 sm:text-center"
            style={{ animationDelay: `${i * 120}ms` }}
          >
            <span
              aria-hidden
              className="relative grid size-12 shrink-0 place-items-center rounded-xl border-2 border-bg bg-accent shadow-[2px_3px_0_rgb(0_0_0/0.55)] sm:size-14"
              style={{ rotate: `${TILTS[i % TILTS.length]}deg` }}
            >
              {c.anim === 'tap' && !fewer && <span className="wm-r-ring absolute inset-0 rounded-xl border-2 border-accent" />}
              <span
                className={`text-2xl leading-none sm:text-[28px] ${fewer ? '' : `wm-r-anim-${c.anim}`}`}
                style={{ animationDelay: `${i * 250}ms` }}
              >
                {c.icon}
              </span>
            </span>
            <span className="flex min-w-0 items-baseline gap-1.5 text-sm leading-snug font-semibold sm:flex-col sm:items-center sm:gap-0.5">
              <span className="font-mono text-[11px] font-bold text-accent">{i + 1}</span>
              {c.text}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
