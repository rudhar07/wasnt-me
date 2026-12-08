'use client';

import type { Category } from '@wasnt-me/engine';

/** How many cards in a category the notebook hasn't ruled out yet. */
export function leftIn(cat: Category, ruledOut: Set<string>): number {
  return cat.cards.reduce((n, card) => n + (ruledOut.has(card.id) ? 0 : 1), 0);
}

/**
 * A compact "suspects left" meter: one segmented bar per category, one segment per card.
 * Fixed height, so the card grid below never jumps when it changes.
 */
export function SuspectMeter({ cats, ruledOut }: { cats: Category[]; ruledOut: Set<string> }) {
  const total = cats.reduce((n, cat) => n + leftIn(cat, ruledOut), 0);
  return (
    <div className="flex h-10 flex-col justify-center gap-1.5" data-testid="suspect-meter">
      <div className="flex items-center gap-2">
        {cats.map((cat) => (
          <div key={cat.id} className="flex flex-1 gap-0.5" title={`${cat.label}: ${leftIn(cat, ruledOut)} left`}>
            {cat.cards.map((card) => (
              <span
                key={card.id}
                className={`h-1.5 flex-1 rounded-full ${ruledOut.has(card.id) ? 'bg-line' : 'bg-muted'}`}
                aria-hidden
              />
            ))}
          </div>
        ))}
      </div>
      <div className="font-mono text-[11px] text-muted" aria-hidden>
        {total} {total === 1 ? 'suspect' : 'suspects'} left
      </div>
    </div>
  );
}
