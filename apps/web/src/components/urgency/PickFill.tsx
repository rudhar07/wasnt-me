'use client';

/**
 * Make theory filling up as the rows get picked: ink rising from the left behind the label, a
 * step per row and back again when one is un-picked. Until it's full the button is charcoal and
 * the ink a dark red; the last pick turns it the full evidence red. Sits behind the text of an
 * `isolate` parent. Only its transform moves (Fewer animations: it jumps).
 * `part` is 0 to 1.
 */
export function PickFill({ part }: { part: number }) {
  return (
    <span aria-hidden data-testid="pick-fill" className="pointer-events-none absolute inset-0 -z-1 overflow-hidden rounded-[inherit]">
      <span
        className={`absolute inset-0 origin-left transition-transform duration-200 ease-out ${part >= 1 ? 'bg-red' : 'bg-red-dark'}`}
        style={{ transform: `scaleX(${part})` }}
      />
      {/* The outline of the empty pad, so it reads as something to fill. */}
      {part < 1 && <span className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_var(--color-red-dark)]" />}
    </span>
  );
}
