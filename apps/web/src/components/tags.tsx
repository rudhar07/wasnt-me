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
      className={`inline-flex items-center gap-1.5 rounded-full border-2 border-line bg-panel-2/70 px-3 py-1 text-xs font-bold text-ink ${className}`}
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
    ok: 'bg-ok text-bg',
    warn: 'bg-warn text-bg',
    ink: 'bg-ink text-bg',
  } as const;
  return (
    <span
      className={`inline-block rounded-md border-2 border-bg px-2 py-0.5 font-mono text-[10px] font-black tracking-wider uppercase shadow-[2px_3px_0_rgb(0_0_0/0.55)] ${tones[tone]} ${className}`}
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
      className={`grid size-6 shrink-0 place-items-center rounded-full bg-accent font-mono text-[11px] font-black text-accent-ink ${className}`}
    >
      {n}
    </span>
  );
}
