'use client';

// Illustrated mugshots for the "who" cards, drawn in Alibi's style (see components/Mascot.tsx):
// anthropomorphic produce and creatures, thick dark-brown outline, soft top-left light, big eyes,
// head-and-shoulders 3/4 view on an aged-paper police height chart.

import { memo, useId } from 'react';
import { Backdrop, Face, MoodFx, UnifyFilter, exprFor, type Ids, type Suspect, type SuspectMood } from './kit';
import { POSTMORTEM_CAST } from './postmortem';
import { MAGGI_CAST } from './maggi';
import { STOLEN_PROOF_CAST } from './stolenProof';
import { SHAADI_CAST } from './shaadi';
import { GROUP_PROJECT_CAST, GROUP_PROJECT_EXTRA_CAST } from './groupProject';

export type { SuspectMood } from './kit';
export { SUSPECT_MOODS } from './kit';

const CAST: Record<string, Suspect> = {
  ...POSTMORTEM_CAST,
  ...MAGGI_CAST,
  ...STOLEN_PROOF_CAST,
  ...SHAADI_CAST,
  ...GROUP_PROJECT_CAST,
  ...GROUP_PROJECT_EXTRA_CAST,
};

/** Every card id that has a portrait. */
export const PORTRAIT_IDS: readonly string[] = Object.keys(CAST);

/** Accepts a bare card id ("founder") or a namespaced one ("who:founder", "postmortem/founder"). */
function lookup(cardId: string): Suspect | undefined {
  return CAST[cardId] ?? CAST[cardId.split(/[:/]/).pop() ?? ''];
}

/** True when `cardId` has an illustrated portrait. */
export function hasPortrait(cardId: string): boolean {
  return lookup(cardId) !== undefined;
}

/**
 * The illustrated mugshot for a suspect ("who") card. Returns null for cards with no portrait,
 * so callers can fall back to their icon art.
 * Memoised: its props are plain values, and each drawing is ~100 SVG nodes, so re-rendering
 * every portrait on the board, in the hand and in dialogs on every tap and game update was wasted
 * work for a picture that hadn't changed.
 */
export const SuspectPortrait = memo(function SuspectPortrait({
  cardId,
  mood = 'neutral',
  size = 120,
  className,
  title = null,
  backdrop = true,
}: {
  cardId: string;
  mood?: SuspectMood;
  size?: number;
  className?: string;
  /** Accessible name; null (the default) hides the art from assistive tech. */
  title?: string | null;
  /** The aged-paper height-chart behind the suspect. */
  backdrop?: boolean;
}) {
  const s = lookup(cardId);
  if (!s) return null;
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
    >
      <SuspectShapes suspect={s} mood={mood} backdrop={backdrop} />
    </svg>
  );
});

/** The drawing itself, for embedding in another SVG. */
export function SuspectShapes({ suspect, mood = 'neutral', backdrop = true, idPrefix }: { suspect: Suspect; mood?: SuspectMood; backdrop?: boolean; idPrefix?: string }) {
  const rid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ids: Ids = (n) => `${idPrefix ?? `s${rid}`}-${n}`;
  const expr = exprFor(suspect, mood);
  return (
    <>
      <defs>
        <UnifyFilter id={ids('unify')} />
        <clipPath id={ids('frame')}>
          <rect width="120" height="120" />
        </clipPath>
      </defs>
      <g filter={`url(#${ids('unify')})`} clipPath={`url(#${ids('frame')})`}>
        {backdrop && <Backdrop ids={ids} />}
        {suspect.draw({ ids, mood, expr, face: (geo) => <Face geo={geo} expr={expr} /> })}
        <MoodFx fx={expr.fx ?? []} head={suspect.head} />
      </g>
    </>
  );
}
