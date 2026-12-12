// Small labels used across the landing page, lobby and rules: info chips ("3–6 players",
// "~15 min", "Deduction"), tilted sticker tags ("NEW!", "vs bots") and numbered step dots.
import { MAX_PLAYERS, MIN_PLAYERS } from '@wasnt-me/engine';

/** What the game is, at a glance. */
export const GAME_INFO = {
  players: `${MIN_PLAYERS}–${MAX_PLAYERS} players`,
  minutes: '~15 min',
  genre: 'Deduction',
} as const;

/** A rounded chip with an icon, e.g. 👥 3–6 players. */
export function InfoChip({ icon, children, className = '' }: { icon: string; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[3px] bg-panel px-3 py-1 font-mono text-xs text-ink shadow-[0_1px_1px_rgb(60_40_20/0.15),0_3px_6px_-2px_rgb(60_40_20/0.3)] ${className}`}
    >
      <span aria-hidden className="text-sm leading-none">
        {icon}
      </span>
      {children}
    </span>
  );
}

/** The three standard chips: players, length, kind of game. */
export function GameInfoChips({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <InfoChip icon="👥">{GAME_INFO.players}</InfoChip>
      <InfoChip icon="⏱️">{GAME_INFO.minutes}</InfoChip>
      <InfoChip icon="🕵️">{GAME_INFO.genre}</InfoChip>
    </div>
  );
}

/** A small tilted sticker, like a label slapped on a case file. */
export function Sticker({
  children,
  tone = 'accent',
  tilt = -4,
  className = '',
}: {
  children: React.ReactNode;
  tone?: 'accent' | 'ok' | 'warn' | 'ink';
  tilt?: number;
  className?: string;
}) {
  const tones = {
    accent: 'bg-accent text-accent-ink',
    ok: 'bg-ok text-panel',
    warn: 'bg-warn text-panel',
    ink: 'bg-[#1c1a17] text-panel',
  } as const;
  return (
    <span
      className={`inline-block rounded-[2px] px-2 py-0.5 font-mono text-[11px] tracking-wider uppercase shadow-[0_1px_1px_rgb(0_0_0/0.2),1px_3px_5px_-1px_rgb(40_25_10/0.4)] ${tones[tone]} ${className}`}
      style={{ rotate: `${tilt}deg` }}
    >
      {children}
    </span>
  );
}

/** A numbered dot for step lists. */
export function StepDot({ n, className = '' }: { n: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={`grid size-6 shrink-0 place-items-center rounded-full bg-accent font-mono text-[12px] text-accent-ink shadow-[0_1px_2px_rgb(0_0_0/0.3)] ${className}`}
    >
      {n}
    </span>
  );
}
