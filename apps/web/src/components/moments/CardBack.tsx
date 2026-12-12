/** The back of a suspect card: coral crosshatch with a question-mark seal. Purely decorative. */
export function CardBack({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`flex items-center justify-center overflow-hidden rounded-sm border-[6px] border-panel bg-manila shadow-[0_4px_10px_rgb(28_26_23/0.35)] ${className}`}
      style={{
        backgroundImage:
          'repeating-linear-gradient(45deg, rgb(200 40 30 / 0.18) 0 6px, transparent 6px 12px), repeating-linear-gradient(-45deg, rgb(200 40 30 / 0.12) 0 6px, transparent 6px 12px)',
      }}
    >
      <span className="flex size-12 items-center justify-center rounded-full border-2 border-accent bg-panel font-display text-2xl text-accent-text shadow-[0_0_0_4px_rgb(200_40_30/0.15)]">
        ?
      </span>
    </span>
  );
}
