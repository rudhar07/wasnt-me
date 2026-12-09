import type { Case } from '@wasnt-me/engine';

/**
 * The picked case as a tilted cover sticker: a 2×2 grid of one card from each category
 * (a suspect, a method, a place, a time) over the case name. No images, just emoji.
 * Purely decorative; the case title is printed next to it in the hero.
 */
export function CaseCover({ c, tilt = -4, className = '' }: { c: Case; tilt?: number; className?: string }) {
  const icons = c.categories.slice(0, 4).map((cat) => cat.cards[0]?.emoji ?? '❓');
  return (
    <div
      aria-hidden
      className={`relative flex aspect-square flex-col overflow-hidden rounded-xl border-[3px] border-ink bg-panel-2 shadow-[4px_5px_0_rgb(0_0_0/0.55)] ${className}`}
      style={{ rotate: `${tilt}deg`, background: 'radial-gradient(120% 90% at 0% 0%, rgb(255 90 54 / 0.32), transparent 65%), var(--color-panel-2)' }}
    >
      <div className="grid min-h-0 flex-1 grid-cols-2 place-items-center gap-0.5 p-1.5 text-xl leading-none min-[380px]:p-2 min-[380px]:text-2xl sm:text-3xl">
        {icons.map((e, i) => (
          <span key={i} style={{ rotate: `${(i % 2 ? 1 : -1) * (4 + i * 2)}deg` }}>
            {e}
          </span>
        ))}
      </div>
      <div className="shrink-0 truncate border-t-2 border-ink bg-accent px-1.5 py-1 text-center font-mono text-[9px] font-black tracking-wider text-accent-ink uppercase sm:text-[10px]">
        {c.title}
      </div>
      <span className="absolute top-1 right-1 hidden rounded min-[380px]:block bg-bg/70 px-1 font-mono text-[8px] font-bold tracking-widest text-muted">FILE</span>
    </div>
  );
}
