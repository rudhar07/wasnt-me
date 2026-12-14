import type { Mark } from '@/lib/notebook';

/**
 * A notebook mark drawn as thick felt-pen strokes, so each one differs by SHAPE as well as
 * colour (a tick, a cross, a question mark, a pencil dot) and still reads for colour-blind
 * players and at a glance. A mark the game filled in itself (`auto`) sits inside a hand-drawn
 * ring on a soft wash of its colour: same family, clearly not your own handwriting.
 * A blank with `hint` (the player passed on a theory naming this card) shows a small, thin
 * pencilled cross instead of the dot: a note in the margin, clearly not a mark of your own.
 * A `quiet` cross (a Rookie notebook working out that a player doesn't hold a card) is a slim,
 * solid pencil cross with no ring: certain, but the rings stay for what matters most (the Answer?
 * column, and who holds what), so a filled-in grid doesn't turn into a wall of red rings.
 * Colour comes from currentColor.
 */
export function MarkGlyph({ mark, auto = false, hint = false, quiet = false, className = '' }: { mark: Mark; auto?: boolean; hint?: boolean; quiet?: boolean; className?: string }) {
  if (quiet && mark === 'x')
    return (
      <svg aria-hidden viewBox="0 0 32 32" className={`block ${className}`} fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.4">
        <path d="M11.2 10.8c3.2 3.4 6.4 6.9 9.8 10.6" />
        <path d="M20.8 10.6c-3.4 3.1-6.6 6.6-9.8 10.9" />
      </svg>
    );
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={`block ${className}`} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      {auto && mark !== '' && (
        <>
          <circle cx="16" cy="16" r="14" fill="currentColor" stroke="none" opacity="0.16" />
          {/* A ring drawn in one go, ending a little past where it started. */}
          <path d="M17.5 2.3C25 2.6 29.8 8.6 29.6 16.2 29.4 23.6 23.6 29.6 16 29.6 8.3 29.6 2.4 23.4 2.5 15.8 2.6 8.4 8.2 2.6 15 2.4c2.4 0 4.6.6 6.4 1.6" strokeWidth="1.8" />
        </>
      )}
      <g transform={auto ? 'translate(16 16) scale(0.72) translate(-16 -16)' : undefined} strokeWidth={auto ? 4.4 : 3.8}>
        {mark === 'check' && <path d="M6.2 16.8c2.1 1.7 4 4 5.6 6.9C14.6 16.4 19.2 10.2 26.2 5.6" />}
        {mark === 'x' && (
          <>
            <path d="M7.6 6.8c5 5.4 10.6 11.4 16.9 18.4" />
            <path d="M24.6 6.4C18.6 11.6 12.8 17.6 7.2 25.4" />
          </>
        )}
        {mark === 'maybe' && (
          <>
            <path d="M10.6 11.4c.1-3.6 2.6-5.8 5.6-5.8 3.2 0 5.4 2.1 5.4 4.8 0 3.6-4.8 4.3-5.2 8.8" />
            <circle cx="16.3" cy="25.4" r="1.6" fill="currentColor" stroke="none" />
          </>
        )}
      </g>
      {mark === '' && !hint && <circle cx="16" cy="16" r="1.7" fill="currentColor" stroke="none" />}
      {mark === '' && hint && (
        <g strokeWidth="1.6" strokeDasharray="2.2 2">
          <path d="M11.5 11.2l9.2 9.6" />
          <path d="M20.6 11l-9.2 9.8" />
        </g>
      )}
    </svg>
  );
}
