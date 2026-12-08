/** The back of a suspect card: coral crosshatch with a question-mark seal. Purely decorative. */
export function CardBack({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`flex items-center justify-center overflow-hidden rounded-xl border-2 border-accent bg-panel-2 ${className}`}
      style={{
        backgroundImage:
          'repeating-linear-gradient(45deg, rgb(255 90 54 / 0.18) 0 6px, transparent 6px 12px), repeating-linear-gradient(-45deg, rgb(255 90 54 / 0.12) 0 6px, transparent 6px 12px)',
      }}
    >
      <span className="flex size-12 items-center justify-center rounded-full border-2 border-accent bg-bg text-2xl font-black text-accent shadow-[0_0_0_4px_rgb(255_90_54/0.15)]">
        ?
      </span>
    </span>
  );
}
