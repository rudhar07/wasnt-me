import type { Card } from '@wasnt-me/engine';
import type { CSSProperties, ReactNode } from 'react';
import { cardIcon } from '@/lib/cardIcons';
import { hasPortrait, SuspectPortrait } from '../suspects/SuspectPortrait';

/**
 * Evidence on the desk. Every card is the same aged photo print under the same lamp: a paper
 * face with grain and a soft vignette, a picture window with the card's ink-line icon (or a
 * suspect's portrait) big in the middle, and a typed label along the bottom (in capitals on the board). Each category keeps
 * a quiet touch of its own inside the window: people are polaroids, objects sit behind an
 * evidence-bag seal, places have a faint floor plan behind them, times a calendar header.
 * Plain markup and CSS only (no motion), so it can be used anywhere, big or small.
 */

export type ArtKind = 'polaroid' | 'bag' | 'plan' | 'calendar';

/** Which art a category's cards get. Unknown categories fall back to a polaroid. */
export function artFor(categoryId: string | undefined): ArtKind {
  const id = (categoryId ?? '').toLowerCase();
  if (id === 'how' || id === 'what' || id === 'weapon' || id === 'with') return 'bag';
  if (id === 'where' || id === 'place' || id === 'room') return 'plan';
  if (id === 'when' || id === 'time') return 'calendar';
  return 'polaroid';
}

/**
 * A card's full name for a big card's label: "Tripped over the power cable" where a small card
 * says "Power cable". A time card drops its hour ("Lunch (1 PM)" → "Lunch"): its calendar strip
 * already shows it.
 */
export function longName(card: Card): string {
  return timeOf(card) ? card.name.replace(/\s*\([^)]*\)\s*$/, '') : card.name;
}

/** Letters in a name's longest word, counting a hyphen as a place it may wrap ("Lights-" "Out"). */
function longestWord(name: string): number {
  return Math.max(0, ...name.split(/\s+|(?<=-)/).map((w) => w.length));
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
export function tiltFor(id: string, max = 2): number {
  const t = ((hash(id) % 1000) / 1000) * 2 - 1;
  const deg = t * max;
  const floor = Math.min(0.6, max / 3);
  return Math.abs(deg) < floor ? (deg < 0 ? -floor : floor) : Math.round(deg * 10) / 10;
}

/** A push pin, centred on its parent's top edge. Red when it's the one that matters. */
export function Pin({ red = false, className = '' }: { red?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute top-0 left-1/2 z-[2] block -translate-x-1/2 -translate-y-1/2 rounded-full ${red ? 'size-3.5' : 'size-3'} ${className}`}
      style={{
        background: red
          ? 'radial-gradient(circle at 35% 30%, var(--color-red-light) 0 18%, var(--color-red) 45%, var(--red-shadow) 100%)'
          : 'radial-gradient(circle at 35% 30%, #CFC2A5 0 18%, #8E7449 45%, #4A3C29 100%)',
        boxShadow: '1px 2px 2px rgb(0 0 0 / 0.45)',
      }}
    />
  );
}

/** One strip of tape across the top edge of its (relative) parent, set a little off-centre by id. */
export function Tape({ seed = '', className = '' }: { seed?: string; className?: string }) {
  const h = hash(seed);
  const left = 38 + (h % 24); // 38%..61%
  const rot = ((h >> 5) % 9) - 4; // -4..4deg
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute -top-1.5 z-[2] block h-3 w-[42%] max-w-12 -translate-x-1/2 ${className}`}
      style={{
        left: `${left}%`,
        rotate: `${rot}deg`,
        background: 'var(--color-tape, rgb(207 194 165 / 0.4))',
        boxShadow: '0 1px 1px rgb(0 0 0 / 0.3)',
        clipPath: 'polygon(0 10%, 5% 0, 95% 8%, 100% 0, 97% 50%, 100% 100%, 4% 92%, 0 100%, 3% 50%)',
      }}
    />
  );
}

export type ArtSize = 'board' | 'mini' | 'zoom';

/** The time printed in a "when" card's name ("Lunch (1 PM)", "The 2 AM Deploy"), for its calendar header. */
export function timeOf(card: Card): string | null {
  const m = card.name.match(/\d{1,2}(?::\d\d)?\s?[AP]M/i);
  return m ? m[0].toUpperCase() : null;
}

/**
 * The picture itself: the suspect's portrait for a person who has one, otherwise the card's
 * ink icon. Fills its box; colour comes from the paper's ink.
 */
export function CardPicture({ card, kind, dim = false }: { card: Card; kind: ArtKind; dim?: boolean }) {
  if (kind === 'polaroid' && hasPortrait(card.id))
    // Same face ruled out or not, so the suspect on the board still looks like the one in your hand.
    return <SuspectPortrait cardId={card.id} mood="neutral" className="block size-full" title={null} />;
  const Icon = cardIcon(card.id);
  return <Icon aria-hidden size="100%" weight="regular" className="block size-full" />;
}

type ArtProps = {
  card: Card;
  kind: ArtKind;
  /** Its exhibit letter in its category (A, B, ...), typed small on evidence bags. */
  exhibit?: string;
  /** What goes in the picture box; defaults to <CardPicture>. */
  face?: ReactNode;
  /** The typed label; defaults to the card's short name. */
  caption?: ReactNode;
  /** A line under the label (the zoomed card shows the case's phrase). */
  note?: ReactNode;
  size?: ArtSize;
  /** Held on with one strip of tape (the board pins its cards instead, so: none). */
  fixing?: 'tape' | 'none';
  /** Greyed (ruled out). */
  dim?: boolean;
  className?: string;
  style?: CSSProperties;
};

// A board card under 6rem keeps the thin border, so its label has the room for its longest word.
const PAD: Record<ArtSize, string> = { board: 'p-1 @[6rem]/card:p-1.5', mini: 'p-1', zoom: 'p-3' };
const LABEL: Record<ArtSize, string> = {
  // Shrinks (down to 10px) with the card, 12px once there's room. A long word ("Boardroom",
  // "Observatory": --word is its longest word's letters) takes it a step smaller still (8px at
  // least) when that's what fits it on one line of a narrow card: names wrap only between words.
  // A big card on a wide screen (10rem and up) types its label bigger, up to 18px.
  // Always in capitals: in this typewriter face they run about 0.6em a letter, up to 0.622
  // ("Boardroom"), so the size above allows the longest word 0.63. Switching to lower case below 4.75rem left a
  // four-across row (a category with its spare card in) as the one row in mixed case.
  board: 'uppercase min-h-[2lh] px-0.5 pt-1 pb-1 text-[length:clamp(8px,min(max(10px,(100cqi_-_4px)/6.4),(100cqi_-_4px)/max(0.1,var(--word,0)*0.63)),12px)] @[10rem]/face:px-1.5 @[10rem]/face:pt-1.5 @[10rem]/face:text-[length:clamp(12px,calc(100cqi/14),18px)] short:min-h-0',
  mini: 'px-0.5 pt-1 pb-0.5 text-[12px]',
  zoom: 'px-1 pt-2.5 pb-1 text-lg @[26rem]/face:text-2xl @[36rem]/face:text-3xl',
};

/** The paper the whole set is printed on: grain, a warm vignette at the edges, the lamp from above. */
const FACE_BG = [
  'radial-gradient(ellipse 85% 75% at 50% 38%, transparent 55%, rgb(74 52 26 / 0.28) 100%)',
  'linear-gradient(180deg, rgb(255 248 230 / 0.12), transparent 40%)',
  'var(--grain)',
].join(', ');

/** Each category's quiet touch inside the picture window, behind the picture. */
function Motif({ card, kind, exhibit, size, portrait }: { card: Card; kind: ArtKind; exhibit?: string; size: ArtSize; portrait: boolean }) {
  const big = size === 'zoom';
  if (kind === 'bag')
    return (
      <>
        {/* The bag's zip and its red seal strip across the top, a sheen across the plastic. */}
        <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-paper/80" />
        <span aria-hidden className={`absolute inset-x-0 top-[2px] flex items-center justify-center bg-accent ${big ? 'h-5' : 'h-2 @[10rem]/face:h-4 @[16rem]/face:h-6'}`}>
          <span className={`font-mono leading-none text-accent-ink ${big ? 'text-[11px] tracking-[0.3em]' : 'hidden text-[10px] tracking-[0.25em] @[10rem]/face:inline @[16rem]/face:text-sm'}`}>EVIDENCE</span>
        </span>
        <span
          aria-hidden
          className="absolute inset-0"
          style={{ background: 'linear-gradient(118deg, rgb(255 250 235 / 0.32) 0 12%, transparent 26% 70%, rgb(255 250 235 / 0.2) 84%, transparent)' }}
        />
        {exhibit && (
          <span aria-hidden className={`absolute right-1 bottom-0.5 font-mono leading-none text-muted ${big ? 'text-sm' : 'text-[10px] @[10rem]/face:right-1.5 @[10rem]/face:bottom-1 @[10rem]/face:text-xs @[16rem]/face:right-2.5 @[16rem]/face:bottom-2 @[16rem]/face:text-base'}`}>
            {exhibit}
          </span>
        )}
      </>
    );
  if (kind === 'plan')
    return (
      // A faint pen floor plan: an outer wall, two inner walls and a door gap.
      <span
        aria-hidden
        className="absolute inset-[9%]"
        style={{
          border: '1.5px solid rgb(59 48 34 / 0.28)',
          borderTopColor: 'transparent',
          backgroundImage:
            'linear-gradient(rgb(59 48 34 / 0.28), rgb(59 48 34 / 0.28)), linear-gradient(rgb(59 48 34 / 0.28), rgb(59 48 34 / 0.28)), linear-gradient(rgb(59 48 34 / 0.28), rgb(59 48 34 / 0.28)), repeating-linear-gradient(0deg, rgb(59 48 34 / 0.07) 0 1px, transparent 1px 7px), repeating-linear-gradient(90deg, rgb(59 48 34 / 0.07) 0 1px, transparent 1px 7px)',
          backgroundSize: '1.5px 42%, 36% 1.5px, 30% 1.5px, auto, auto',
          backgroundPosition: '64% 0, 0 62%, 100% 0, 0 0, 0 0',
          backgroundRepeat: 'no-repeat, no-repeat, no-repeat, repeat, repeat',
        }}
      />
    );
  if (kind === 'calendar') {
    const time = timeOf(card);
    return (
      // A desk-calendar page header: the red strip with its two ring holes, the hour typed in.
      // On a narrow card the ring holes step aside so a long hour ("12:30 AM") stays on one line.
      <span aria-hidden className={`absolute inset-x-0 top-0 flex items-center justify-between bg-accent ${big ? 'h-6 px-3' : 'h-3.5 px-1.5 @max-[5.5rem]/face:justify-center @max-[5.5rem]/face:px-0.5 @[10rem]/face:h-5 @[10rem]/face:px-2.5 @[16rem]/face:h-7 @[16rem]/face:px-3.5'}`}>
        <span className={`rounded-full bg-photo/80 shadow-[inset_0_1px_1px_rgb(0_0_0/0.5)] ${big ? 'size-2' : 'size-1 @max-[5.5rem]/face:hidden @[10rem]/face:size-1.5 @[16rem]/face:size-2.5'}`} />
        {time && (
          <span className={`font-mono leading-none whitespace-nowrap text-accent-ink ${big ? 'text-sm tracking-wider' : 'text-[10px] tracking-wider @max-[5.5rem]/face:tracking-[-0.02em] @[10rem]/face:text-xs @[16rem]/face:text-base'}`}>{time}</span>
        )}
        <span className={`rounded-full bg-photo/80 shadow-[inset_0_1px_1px_rgb(0_0_0/0.5)] ${big ? 'size-2' : 'size-1 @max-[5.5rem]/face:hidden @[10rem]/face:size-1.5 @[16rem]/face:size-2.5'}`} />
      </span>
    );
  }
  // A person: a plain print. With a portrait, the photo is the dark studio backdrop.
  return portrait ? null : (
    <span aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 40%, rgb(255 250 235 / 0.22), transparent 70%)' }} />
  );
}

/** A card's evidence face: the one design every card on the desk shares. */
export function EvidenceArt({
  card,
  kind,
  exhibit,
  face,
  caption,
  note,
  size = 'board',
  fixing = 'none',
  dim = false,
  className = '',
  style,
}: ArtProps) {
  const portrait = kind === 'polaroid' && hasPortrait(card.id);
  // Calendar and bag headers sit over the top of the window: push the picture down a touch.
  const headed = kind === 'calendar' || kind === 'bag';
  return (
    <span
      data-art={kind}
      className={`@container/face peer/art paper-scope relative flex w-full flex-col rounded-sm bg-paper text-paper-ink ${PAD[size]} ${kind === 'polaroid' ? 'pb-0' : ''} ${className}`}
      style={{ backgroundImage: FACE_BG, boxShadow: 'var(--shadow-paper)', ...style }}
    >
      {fixing === 'tape' && <Tape seed={card.id} />}
      <span
        className={`relative flex w-full items-center justify-center overflow-hidden rounded-sm ${
          // A laptop 900px tall or less: a landscape print, so all four rows fit the height.
          size === 'board' ? 'aspect-square short:aspect-[2/1] lg:[@media(max-height:900px)]:aspect-[4/3]' : 'aspect-square'
        } ${dim ? 'opacity-70 saturate-[0.45]' : ''}`}
        style={{
          background: portrait ? 'var(--color-photo)' : 'var(--color-paper-2)',
          boxShadow: 'inset 0 0 0 1px rgb(28 26 23 / 0.14), inset 0 0 14px rgb(60 40 20 / 0.3)',
        }}
      >
        <Motif card={card} kind={kind} exhibit={exhibit} size={size} portrait={portrait} />
        <span
          className={`relative block text-ink/85 ${portrait ? 'size-full' : `aspect-square ${size === 'zoom' ? 'w-[56%]' : 'w-[60%] short:w-auto short:h-[62%] lg:[@media(max-height:900px)]:w-auto lg:[@media(max-height:900px)]:h-[68%]'}`} ${
            headed && !portrait ? 'mt-[10%]' : ''
          }`}
        >
          {face ?? <CardPicture card={card} kind={kind} dim={dim} />}
        </span>
      </span>
      <span
        // Breaks a word only if even the smallest type can't fit it on a line (never seen in play).
        className={`block text-center font-mono leading-[1.15] tracking-[-0.02em] text-ink @[4.75rem]/face:uppercase [overflow-wrap:break-word] ${LABEL[size]} ${
          kind === 'polaroid' ? (size === 'zoom' ? 'pb-4' : 'pb-1.5') : ''
        }`}
        style={{ '--word': longestWord(card.short) } as CSSProperties}
      >
        {caption ?? card.short}
      </span>
      {note}
    </span>
  );
}

/** A small square print of a card's picture (lists and the hand fan): same paper, same ink. */
export function CardThumb({ card, kind, className = 'size-9' }: { card: Card; kind: ArtKind; className?: string }) {
  const portrait = kind === 'polaroid' && hasPortrait(card.id);
  return (
    <span
      aria-hidden
      className={`paper-scope relative flex shrink-0 items-center justify-center overflow-hidden rounded-sm text-paper-ink ${className}`}
      style={{
        background: portrait ? 'var(--color-photo)' : 'var(--color-paper-2)',
        boxShadow: 'inset 0 0 0 1px rgb(28 26 23 / 0.16), inset 0 0 8px rgb(60 40 20 / 0.28)',
      }}
    >
      <span className={`block text-ink/85 ${portrait ? 'size-full' : 'size-[64%]'}`}>
        <CardPicture card={card} kind={kind} />
      </span>
    </span>
  );
}

/**
 * Where a corner tag sits: over the card's top corner, or, on a time card (whose red calendar
 * strip carries the hour right across the top), just under that strip so the hour stays readable.
 * Keyed off the <EvidenceArt> before it in the same parent.
 */
const TAG_SPOT =
  '-top-1.5 -right-1.5 peer-data-[art=calendar]/art:top-5 sm:peer-data-[art=calendar]/art:top-[22px] @[10rem]/card:peer-data-[art=calendar]/art:top-[28px] @[16rem]/card:peer-data-[art=calendar]/art:top-[36px]';
/** On a big board card (its button is the "card" container) the tags grow with it. */
const TAG_BIG = '@[10rem]/card:px-2 @[10rem]/card:py-1 @[10rem]/card:text-xs @[16rem]/card:text-sm';

/** The "MINE" tag on a card's corner (cards in your hand): a strip of red label tape, typed. */
export function MineSticky({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute ${TAG_SPOT} z-[3] block rotate-[6deg] rounded-sm bg-accent px-1.5 py-[3px] font-mono text-[10px] leading-none tracking-wider text-accent-ink shadow-[1px_2px_3px_rgb(0_0_0/0.35)] ${TAG_BIG} ${className}`}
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
      className={`paper-scope pointer-events-none absolute ${TAG_SPOT} z-[3] block -rotate-[5deg] rounded-sm border border-pen bg-paper-2 px-1 py-[3px] font-mono text-[9px] leading-none tracking-wider text-pen shadow-[1px_2px_3px_rgb(0_0_0/0.35)] ${TAG_BIG} ${className}`}
    >
      FACE UP
    </span>
  );
}
