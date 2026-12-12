import type { Card } from '@wasnt-me/engine';
import type { CSSProperties, ReactNode } from 'react';

/**
 * Evidence on the desk: every card is drawn as the physical thing it is. People are polaroids,
 * objects sit in a zip-lock evidence bag, places are a pen floor plan, times a torn calendar page.
 * Plain markup and CSS only (no motion), so it can be used anywhere, big or small.
 */

/** Colours with fallbacks, so the art reads right even before the desk tokens are loaded. */
const C = {
  photo: 'var(--color-photo, #2A2520)',
  pen: 'var(--color-pen, #23407A)',
  tape: 'var(--color-tape, rgb(207 194 165 / 0.4))',
} as const;

export type ArtKind = 'polaroid' | 'bag' | 'plan' | 'calendar';

/** Which art a category's cards get. Unknown categories fall back to a polaroid. */
export function artFor(categoryId: string | undefined): ArtKind {
  const id = (categoryId ?? '').toLowerCase();
  if (id === 'how' || id === 'what' || id === 'weapon' || id === 'with') return 'bag';
  if (id === 'where' || id === 'place' || id === 'room') return 'plan';
  if (id === 'when' || id === 'time') return 'calendar';
  return 'polaroid';
}

/** A small, stable hash of a string (FNV-1a), so a card's tilt is the same on every render and every device. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A tilt between -max and +max degrees, fixed per id (never 0, so nothing looks machine-placed). */
export function tiltFor(id: string, max = 3): number {
  const t = ((hash(id) % 1000) / 1000) * 2 - 1;
  const deg = t * max;
  return Math.abs(deg) < 0.6 ? (deg < 0 ? -0.8 : 0.8) : Math.round(deg * 10) / 10;
}

/** A push pin, centred on its parent's top edge. Red when it's the one that matters. */
export function Pin({ red = false, className = '' }: { red?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute top-0 left-1/2 z-[2] block -translate-x-1/2 -translate-y-1/2 rounded-full ${red ? 'size-3.5' : 'size-3'} ${className}`}
      style={{
        background: red
          ? 'radial-gradient(circle at 35% 30%, #C8675A 0 18%, #A3322A 45%, #5A1712 100%)'
          : 'radial-gradient(circle at 35% 30%, #CFC2A5 0 18%, #8E7449 45%, #4A3C29 100%)',
        boxShadow: '1px 2px 2px rgb(0 0 0 / 0.45)',
      }}
    />
  );
}

/** A strip of tape across a corner of its (relative) parent. */
export function Tape({ corner = 'tr', className = '' }: { corner?: 'tl' | 'tr'; className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute z-[2] block h-3 w-8 ${corner === 'tr' ? '-top-1 -right-2 rotate-[35deg]' : '-top-1 -left-2 -rotate-[35deg]'} ${className}`}
      style={{ background: C.tape, boxShadow: '0 1px 1px rgb(0 0 0 / 0.3)' }}
    />
  );
}

type ArtProps = {
  card: Card;
  /** What goes in the picture; defaults to the card's emoji. */
  face?: ReactNode;
  /** The written name; defaults to the card's name. */
  caption?: ReactNode;
  /** Small (table overlays, mini cards) or the board's size. */
  size?: 'board' | 'mini';
  /** Greyed (ruled out). */
  dim?: boolean;
  className?: string;
  style?: CSSProperties;
};

const faceSize = (size: ArtProps['size']) => (size === 'mini' ? 'text-2xl sm:text-3xl' : 'text-[2.4rem] sm:text-[2.1rem] short:text-2xl');
const handSize = (size: ArtProps['size']) => (size === 'mini' ? 'text-sm' : 'text-[15px] short:text-sm');

/** A person: a polaroid with a dark photo square and the name written underneath. */
export function Polaroid({ card, face, caption, size = 'board', dim, className = '', style }: ArtProps) {
  return (
    <span
      className={`relative flex w-full flex-col bg-paper p-1 pb-0.5 shadow-[0_2px_4px_rgb(0_0_0/0.25),0_6px_12px_-6px_rgb(0_0_0/0.35)] ${className}`}
      style={style}
    >
      <Tape />
      <span
        className={`flex w-full items-center justify-center overflow-hidden ${size === 'mini' ? 'aspect-square' : 'aspect-[5/4] short:aspect-[2/1]'} ${dim ? 'grayscale' : ''}`}
        style={{
          background: `radial-gradient(circle at 50% 35%, rgb(207 194 165 / 0.08), transparent 65%), ${C.photo}`,
          opacity: dim ? 0.55 : 1,
        }}
      >
        <span className={`leading-none ${faceSize(size)}`}>{face ?? card.emoji}</span>
      </span>
      <span className={`font-hand mt-0.5 block min-h-5 px-0.5 text-center leading-tight text-ink ${handSize(size)}`}>{caption ?? card.name}</span>
    </span>
  );
}

/** An object: a see-through zip bag with a red seal strip, and a manila exhibit tag. */
export function EvidenceBag({ card, face, caption, exhibit, size = 'board', dim, className = '', style }: ArtProps & { exhibit?: string }) {
  return (
    <span
      className={`relative flex w-full flex-col items-stretch paper-scope rounded-[3px] border border-paper/50 shadow-[0_2px_4px_rgb(0_0_0/0.35),inset_0_0_0_3px_rgb(207_194_165/0.2)] ${className}`}
      style={{
        background:
          'linear-gradient(115deg, rgb(207 194 165 / 0.6) 0 18%, rgb(207 194 165 / 0.4) 30% 70%, rgb(207 194 165 / 0.55) 85%), rgb(196 182 151 / 0.45)',
        ...style,
      }}
    >
      {/* The zip and the red seal under it. */}
      <span aria-hidden className="block h-[3px] w-full bg-paper/70" />
      <span aria-hidden className="block h-1.5 w-full bg-accent" />
      <span aria-hidden className="mt-0.5 text-center font-mono text-[7px] leading-none tracking-[0.2em] text-accent-text">EVIDENCE</span>
      <span className={`flex items-center justify-center ${size === 'mini' ? 'py-1.5' : 'py-1.5 short:py-0.5'} ${dim ? 'opacity-50 grayscale' : ''}`}>
        <span className={`inline-block rotate-[-14deg] leading-none drop-shadow-[0_2px_1px_rgb(0_0_0/0.25)] ${faceSize(size)}`}>{face ?? card.emoji}</span>
      </span>
      {/* The exhibit tag, tied on at the bottom. */}
      <span
        className="relative mx-1 mb-1 flex bg-manila flex-col items-center rounded-[2px] px-1 py-0.5 text-center shadow-[0_1px_2px_rgb(0_0_0/0.25)]"
       
      >
        <span aria-hidden className="absolute top-1/2 left-1 size-1.5 -translate-y-1/2 rounded-full bg-panel/80" />
        {exhibit && <span className="font-mono text-[7px] leading-none tracking-wider text-ink/80">EXHIBIT {exhibit}</span>}
        <span className={`font-hand block leading-tight text-ink ${handSize(size)}`}>{caption ?? card.name}</span>
      </span>
    </span>
  );
}

/** A place: a scrap of paper with a blue-pen floor plan sketched on it. */
export function FloorPlan({ card, face, caption, size = 'board', dim, className = '', style }: ArtProps) {
  return (
    <span
      className={`relative flex w-full flex-col bg-paper p-1 shadow-[0_2px_4px_rgb(0_0_0/0.22)] ${className}`}
      style={style}
    >
      <Tape corner="tl" />
      <span
        className={`relative flex w-full items-center justify-center ${size === 'mini' ? 'aspect-square' : 'aspect-[5/4] short:aspect-[2/1]'} ${dim ? 'opacity-50 grayscale' : ''}`}
        style={{
          // Faint graph paper, with the outer walls and two inner walls drawn in pen.
          backgroundImage: `linear-gradient(${C.pen}, ${C.pen}), linear-gradient(${C.pen}, ${C.pen}), repeating-linear-gradient(0deg, rgb(35 64 122 / 0.12) 0 1px, transparent 1px 8px), repeating-linear-gradient(90deg, rgb(35 64 122 / 0.12) 0 1px, transparent 1px 8px)`,
          backgroundSize: '1.5px 45%, 40% 1.5px, auto, auto',
          backgroundPosition: '62% 0, 0 64%, 0 0, 0 0',
          backgroundRepeat: 'no-repeat, no-repeat, repeat, repeat',
          outline: `1.5px solid ${C.pen}`,
          outlineOffset: '-3px',
        }}
      >
        <span className={`leading-none ${faceSize(size)}`}>{face ?? card.emoji}</span>
      </span>
      <span className={`font-hand mt-0.5 block min-h-5 px-0.5 text-center leading-tight ${handSize(size)}`} style={{ color: C.pen }}>
        {caption ?? card.name}
      </span>
    </span>
  );
}

/** A time: a page torn off a desk calendar, red header and ring holes on top. */
export function CalendarPage({ card, face, caption, size = 'board', dim, className = '', style }: ArtProps) {
  return (
    <span className={`relative flex w-full flex-col bg-paper shadow-[0_2px_4px_rgb(0_0_0/0.22)] ${className}`} style={style}>
      <span aria-hidden className="flex h-3 items-center justify-center gap-2.5 bg-accent">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-1.5 rounded-full bg-bg/90 shadow-[inset_0_1px_1px_rgb(0_0_0/0.4)]" />
        ))}
      </span>
      <span
        className={`flex items-center justify-center ${size === 'mini' ? 'py-2' : 'py-2 short:py-0.5'} ${dim ? 'opacity-50 grayscale' : ''}`}
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, transparent 0 11px, rgb(91 74 54 / 0.12) 11px 12px)' }}
      >
        <span className={`leading-none ${faceSize(size)}`}>{face ?? card.emoji}</span>
      </span>
      <span className={`font-hand block min-h-5 px-1 pb-1 text-center leading-tight text-ink ${handSize(size)}`}>{caption ?? card.name}</span>
      {/* The torn bottom edge. */}
      <span
        aria-hidden
        className="absolute inset-x-0 -bottom-1 h-1.5 bg-panel"
        style={{ clipPath: 'polygon(0 0,100% 0,100% 40%,92% 100%,84% 30%,75% 90%,66% 20%,57% 100%,48% 35%,38% 95%,29% 25%,20% 85%,11% 30%,4% 90%,0 40%)' }}
      />
    </span>
  );
}

/** The right evidence art for a card, picked by its category. */
export function EvidenceArt({ kind, exhibit, ...props }: ArtProps & { kind: ArtKind; exhibit?: string }) {
  if (kind === 'bag') return <EvidenceBag exhibit={exhibit} {...props} />;
  if (kind === 'plan') return <FloorPlan {...props} />;
  if (kind === 'calendar') return <CalendarPage {...props} />;
  return <Polaroid {...props} />;
}

/** The yellow "MINE" sticky note stuck on a card's corner (cards in your hand). */
export function MineSticky({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`font-marker pointer-events-none absolute -top-1.5 -right-1.5 z-[3] block rotate-[8deg] px-1.5 py-0.5 text-[10px] leading-none bg-sticky text-ink shadow-[1px_2px_3px_rgb(0_0_0/0.3)] ${className}`}
    >
      MINE
    </span>
  );
}

/** A little "ON THE TABLE" tag for face-up cards everyone can see. */
export function TableTag({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute -top-1.5 -right-1.5 z-[3] block -rotate-[6deg] border bg-paper px-1 py-0.5 font-mono text-[7px] leading-none tracking-wider shadow-[1px_2px_3px_rgb(0_0_0/0.25)] ${className}`}
      style={{ color: C.pen, borderColor: C.pen }}
    >
      ON THE TABLE
    </span>
  );
}
