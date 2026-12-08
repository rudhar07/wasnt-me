'use client';

/**
 * Four letter tiles drawn under the real room-code input. Purely visual: the
 * input sits on top (with see-through text) and does all the typing, so
 * keyboards, autofill, screen readers and tests still talk to one <input>.
 */
export function CodeSlots({ value, placeholder = 'CODE' }: { value: string; placeholder?: string }) {
  return (
    <div aria-hidden className="grid h-full grid-cols-4 gap-1.5">
      {Array.from(placeholder).map((hint, i) => {
        const ch = value[i];
        return (
          <div
            key={i}
            className="flex min-h-11 items-center justify-center rounded-lg border border-line bg-panel-2 font-mono text-xl uppercase"
          >
            {ch ?? <span className="text-muted/50">{hint}</span>}
          </div>
        );
      })}
    </div>
  );
}
