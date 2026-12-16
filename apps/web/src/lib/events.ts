// Turns log entries into short, jokey lines. Presentation only.
import type { InkName } from '@/components/icons/Ink';
import { findCard, gameCase, getCase, selectionText, type CardId, type HindsightResult, type LogEntry, type PlayerId, type PlayerView } from '@wasnt-me/engine';

/** An ink icon key, or 'turn' for the "Turn 3 · Arjun" chapter break (drawn as a rule, no icon). */
export type EventIcon = InkName | 'turn';

export interface EventLine {
  seq: number;
  icon: EventIcon;
  /** A specific card this line is about (shown to you / by you): drawn as its card icon in place of `icon`. */
  card?: CardId;
  text: string;
  tone: 'normal' | 'muted' | 'good' | 'bad' | 'private';
}

/** Letters written right to left (Arabic, Hebrew and their neighbours). */
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u;

/**
 * A name ready to sit in one of our sentences. A right-to-left one is fenced off with Unicode's own
 * isolate marks, or it drags the numbers and punctuation after it along: "NAME +3" printed as
 * "3+ NAME", and "by NAME, 2 times" as "by 2 ,NAME times".
 */
export function fenceName(name: string): string {
  return RTL.test(name) ? `\u2068${name}\u2069` : name;
}

export function nameOf(game: PlayerView, id: PlayerId | null | undefined, meId?: string | null): string {
  if (!id) return 'Someone';
  if (meId && id === meId) return 'You';
  return fenceName(game.players.find((p) => p.id === id)?.name ?? 'Someone');
}

export function cardLabel(caseId: string, id: CardId): string {
  const card = findCard(getCase(caseId), id);
  return card ? card.name : id;
}

export function describe(game: PlayerView, entry: LogEntry): EventLine | null {
  const meId = game.me?.id ?? null;
  const n = (id: PlayerId | null | undefined) => nameOf(game, id, meId);
  const c = gameCase(game);
  const sel = (s: Record<string, string>) => selectionText(c, game.categories, s);
  const e = entry.event;
  const line = (icon: EventIcon, text: string, tone: EventLine['tone'] = 'normal'): EventLine => ({ seq: entry.seq, icon, text, tone });

  switch (e.type) {
    case 'gameStarted': {
      const up = e.faceUp.length;
      return line('siren', `Incident opened. ${n(e.firstPlayer)} ${e.firstPlayer === meId ? 'go' : 'goes'} first.${up ? ` ${up} card${up > 1 ? 's are' : ' is'} face-up.` : ''}`);
    }
    case 'turnStarted':
      return line('turn', `Turn ${e.turn} · ${n(e.player)}`, 'muted');
    case 'turnSkipped':
      if (e.reason === 'timeout') return line('alarm', `${n(e.player)} ran out of time. Turn skipped.`, 'muted');
      if (e.reason === 'away') return line('away', `${n(e.player)} ${e.player === meId ? 'were' : 'is'} away. Turn skipped.`, 'muted');
      return line('pip', `${n(e.player)} ${e.player === meId ? 'are' : 'is'} on a PIP. Turn skipped${e.pipLeft ? ` (${e.pipLeft} more)` : ' (PIP over)'}.`, 'muted');
    case 'turnEnded':
      if (e.reason === 'timeout') return line('alarm', `${n(e.player)} ran out of time.`, 'muted');
      if (e.reason === 'away') return line('away', `${n(e.player)} ${e.player === meId ? 'were' : 'is'} away.`, 'muted');
      return null;
    case 'theory':
      return line('search', `${n(e.player)}${e.player === meId ? 'r' : "'s"} theory: ${sel(e.theory)}`);
    case 'couldNotDisprove':
      if (e.lie && e.player === meId && !game.leaker) return line('secret', 'You pretended you couldn’t disprove. Nobody knows. Yet.', 'private');
      if (e.lie) {
        const who = e.player === meId ? "You said you couldn't disprove" : `${n(e.player)} said they couldn't disprove`;
        return line('lie', `${who}. It was a lie!`, 'bad');
      }
      return line('noDisprove', `${n(e.player)} couldn't disprove.`);
    case 'disproved': {
      // Your own card picked for you reads "you", not "they".
      const who = e.by === meId ? 'you' : 'they';
      const late = e.left ? ` (picked at random: ${who} left)` : e.timedOut ? ` (picked at random: ${who} ran out of time)` : '';
      if (e.card && e.to === meId) return { ...line('card', `${n(e.by)} showed you ${cardLabel(game.caseId, e.card)}.${late}`, 'private'), card: e.card };
      if (e.card && e.by === meId) return { ...line('card', `You showed ${n(e.to)} ${cardLabel(game.caseId, e.card)}.${late}`, 'private'), card: e.card };
      return line('card', `${n(e.by)} showed ${e.to === meId ? 'you' : n(e.to)} a card.${late}`);
    }
    case 'nobodyDisproved':
      return line('nobody', 'Nobody could disprove it.');
    case 'ranLogs': {
      if (e.player === meId && e.category && e.attr && e.answer !== undefined) {
        const q = c.categories.find((k) => k.id === e.category)?.attributes.find((a) => a.id === e.attr)?.question ?? 'the logs';
        return line('logs', `You ran the logs: “${q}” ${e.answer ? 'YES' : 'NO'}.`, 'private');
      }
      return line('logs', `${n(e.player)} ran the logs.`);
    }
    case 'accused':
      return e.correct
        ? line('trophy', `${n(e.player)} accused ${sel(e.accusation)} and cracked the case!`, 'good')
        : line('wrong', `${n(e.player)} accused ${sel(e.accusation)}. Wrong! That combination is ruled out.`, 'bad');
    case 'pip':
      return e.player === meId
        ? line('pip', `You've been put on a PIP. Skip ${e.turns} turns.`, 'bad')
        : line('pip', `${n(e.player)} has been put on a PIP. Skip ${e.turns} turns.`, 'bad');
    case 'lockedOut':
      return e.player === meId
        ? line('lock', "You're out of accusations, but you still have to disprove.", 'bad')
        : line('lock', `${n(e.player)} is out of accusations, but still has to disprove.`, 'bad');
    case 'playerLeft':
      return line('door', `${n(e.player)} left. Their cards are face-up: ${e.cards.map((k) => cardLabel(game.caseId, k)).join(', ') || 'none'}.`);
    case 'gameOver':
      if (e.reason === 'solved') return line('closed', `Case closed. ${n(e.winner)} solved it.`, 'good');
      if (e.reason === 'cold') return line('cold', 'Everyone is out of accusations. The case went cold.', 'bad');
      return line('emptyRoom', 'Not enough players left. Case closed.', 'bad');
    case 'voteClosed':
      return line('vote', e.leaker === meId ? 'Votes are in. You were the Leaker.' : `Votes are in. The Leaker was ${n(e.leaker)}.`, 'good');
  }
}

/**
 * How many entries after `afterSeq` print a line in the log. Some print nothing (a turn that just
 * ended), and counting those put a badge on the Log tab with nothing new behind it.
 */
export function countLines(game: PlayerView, afterSeq: number): number {
  let n = 0;
  for (let i = game.log.length - 1; i >= 0 && game.log[i]!.seq > afterSeq; i--) {
    if (describe(game, game.log[i]!)) n++;
  }
  return n;
}

/** One line of Hindsight for the reveal screen. */
export function hindsightLine(game: PlayerView, h: HindsightResult): { icon: InkName; text: string } {
  const meId = game.me?.id ?? null;
  const name = nameOf(game, h.player, meId);
  const you = h.player === meId;
  if (h.accusedTurn !== null) {
    if (h.solvableTurn === null || h.accusedTurn < h.solvableTurn) {
      return { icon: 'dice', text: `${name} accused on turn ${h.accusedTurn}, before it could be proven. Bold.` };
    }
    if (h.firstChanceTurn === h.accusedTurn) {
      return { icon: 'lightning', text: `${name} solved it the moment it became possible.` };
    }
    return { icon: 'hourglass', text: `${name} could have solved it on turn ${h.solvableTurn} and accused on turn ${h.accusedTurn}.` };
  }
  if (h.solvableTurn !== null && h.firstChanceTurn === null && !h.left) {
    // They had it, but the game ended before they got another turn to accuse.
    return { icon: 'alarm', text: `${name} had it on turn ${h.solvableTurn} but never got another turn.` };
  }
  if (h.solvableTurn !== null) {
    return { icon: 'question', text: `${name} could have solved it on turn ${h.solvableTurn}${h.left ? ', then left' : ''}.` };
  }
  return {
    icon: 'question',
    text: `${name} never had enough to be sure (${h.remainingAtEnd} possible answer${h.remainingAtEnd === 1 ? '' : 's'} left${you ? ' for you' : ''}).`,
  };
}
