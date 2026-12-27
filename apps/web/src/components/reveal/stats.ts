import type { PlayerView } from '@wasnt-me/engine';

/** One number for the end-of-game cards. */
export interface GameStat {
  key: string;
  /** Short label on the card (it's narrow on a phone). */
  label: string;
  /** What it means, in full, for screen readers and a hover. */
  long: string;
  value: number;
}

/** This player's own game, from their view of the log (it only holds what they were entitled to see). */
export interface MyGame {
  won: boolean;
  /** Cards other players showed you. */
  seen: number;
  /** Theories you made. */
  theories: number;
  /** Times you ran the logs. */
  logs: number;
  /** Theories of other people's you answered by showing them a card. */
  showed: number;
  /** Turns the whole game lasted. */
  turns: number;
  wrongAccusations: number;
  /** Most answer cards any one of your theories or accusations got right. */
  closest: number;
  /** How many cards make up the answer (3 or 4). */
  total: number;
}

const turnsOf = (game: PlayerView) => game.log.reduce((t, l) => Math.max(t, l.turn), 0);

/** Your own numbers for the game just played, or null for a spectator. */
export function myGame(game: PlayerView): MyGame | null {
  const me = game.me?.id;
  if (!me) return null;
  const answer = game.answer ?? {};
  const right = (sel: Record<string, string | undefined>) => game.categories.filter((cat) => answer[cat] && sel[cat] === answer[cat]).length;
  const out: MyGame = {
    won: game.result?.reason === 'solved' && game.result.winner === me,
    seen: 0,
    theories: 0,
    logs: 0,
    showed: 0,
    turns: turnsOf(game),
    wrongAccusations: 0,
    closest: 0,
    total: game.categories.length,
  };
  for (const { event: e } of game.log) {
    if (e.type === 'theory' && e.player === me) {
      out.theories++;
      out.closest = Math.max(out.closest, right(e.theory));
    } else if (e.type === 'disproved') {
      if (e.to === me) out.seen++;
      // A card shown for you after you'd left the table isn't one you showed.
      else if (e.by === me && !e.left) out.showed++;
    } else if (e.type === 'ranLogs' && e.player === me) out.logs++;
    else if (e.type === 'accused' && e.player === me) {
      if (!e.correct) out.wrongAccusations++;
      out.closest = Math.max(out.closest, right(e.accusation));
    }
  }
  return out;
}

export type Rating = 'Rookie' | 'Sharp' | 'Sherlock';

/** A win in at most this many of your own theories, with no wrong accusation, is a Sherlock. */
export const SHERLOCK_THEORIES = 4;

/**
 * The stamp at the end of your numbers:
 * - Sherlock: you cracked it with no wrong accusation, in at most four theories of your own.
 * - Sharp: any other win; or no win, but one of your theories or accusations had every card of the
 *   answer but one.
 * - Rookie: everything else.
 */
export function ratingOf(g: MyGame): Rating {
  if (g.won) return g.wrongAccusations === 0 && g.theories <= SHERLOCK_THEORIES ? 'Sherlock' : 'Sharp';
  return g.total > 0 && g.closest >= g.total - 1 ? 'Sharp' : 'Rookie';
}

/** One typed line on why the stamp says what it does. */
export function ratingReason(g: MyGame, rating: Rating): string {
  const t = (n: number) => `${n} theor${n === 1 ? 'y' : 'ies'}`;
  if (rating === 'Sherlock') return g.theories ? `Cracked it in ${t(g.theories)}, no wrong calls` : 'Cracked it off everyone else\'s theories';
  if (g.won) return g.wrongAccusations > 0 ? 'Cracked it, after a wrong call' : `Cracked it, in ${t(g.theories)}`;
  if (rating === 'Sharp') return g.closest === g.total ? 'You named the whole answer' : 'One card off the answer';
  return g.closest > 0 ? `Best call: ${g.closest} of ${g.total} right` : 'The answer slipped past you';
}

/** The cards to show: yours, or the table's for a spectator. */
export function statsOf(game: PlayerView): GameStat[] {
  const g = myGame(game);
  if (g) {
    return [
      { key: 'seen', label: 'Seen', long: 'Cards you were shown', value: g.seen },
      { key: 'theories', label: 'Theories', long: 'Theories you made', value: g.theories },
      { key: 'turns', label: 'Turns', long: 'Turns to the end', value: g.turns },
      { key: 'logs', label: 'Logs', long: 'Logs questions you ran', value: g.logs },
      { key: 'showed', label: 'Showed', long: 'Cards you showed others', value: g.showed },
    ];
  }
  const events = game.log.map((l) => l.event);
  const count = (type: string) => events.filter((e) => e.type === type).length;
  return [
    { key: 'turns', label: 'Turns', long: 'Turns to the end', value: turnsOf(game) },
    { key: 'theories', label: 'Theories', long: 'Theories made round the table', value: count('theory') },
    { key: 'shown', label: 'Shown', long: 'Cards shown round the table', value: count('disproved') },
    { key: 'logs', label: 'Logs', long: 'Logs questions run round the table', value: count('ranLogs') },
    { key: 'accused', label: 'Accused', long: 'Accusations made', value: count('accused') },
  ];
}
