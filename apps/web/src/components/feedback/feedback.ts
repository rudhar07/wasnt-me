// Turns new log entries into personal feedback: the "Nice!" / "Oops" sheet that pops up
// from the bottom after something happens to YOU. Pure logic, no React.
import { getCase, type LogEntry, type PlayerView } from '@wasnt-me/engine';
import type { AlibiMood } from '../Mascot';
import type { Sfx } from '@/lib/sound';
import { cardLabel, nameOf } from '@/lib/events';
import { accusationBeats } from '../overlays/accusationTiming';

/** How long the table's "card slides across" animation runs before the sheet should appear. */
const AFTER_SHOWN_MS = 700;
/**
 * The table's accusation drumroll and stamp, which the wrong-accusation sheet should follow: the
 * whole moment for this many cards, so it keeps step when the beats are retuned.
 */
const afterAccusedMs = (cards: number) => accusationBeats(false, cards).total * 1000;

/** good = green, info = blue, warn = amber, bad = red. */
export type FeedbackTone = 'good' | 'info' | 'warn' | 'bad';

export interface FeedbackItem {
  /** The log seq it came from; unique per game. */
  seq: number;
  tone: FeedbackTone;
  headline: string;
  detail: string;
  mood: AlibiMood;
  /** Played when the sheet appears, if sound is on. Null when the game already plays one for it. */
  sfx: Sfx | null;
  /** The game already buzzes the phone for this (lib/sound's useGameSounds): the sheet doesn't again. */
  buzzed?: true;
  /** Wait this long before showing, so a table animation for the same event can play first. */
  delayMs: number;
}

/** Feedback items for a batch of fresh log entries, in the order they happened. */
export function feedbackFrom(game: PlayerView, fresh: LogEntry[]): FeedbackItem[] {
  const me = game.me?.id;
  if (!me) return [];
  const out: FeedbackItem[] = [];
  const name = (id: string | null | undefined) => nameOf(game, id);
  const card = (id: string | undefined) => (id ? cardLabel(game.caseId, id) : 'a card');
  const afterAccused = afterAccusedMs(game.categories.length);

  fresh.forEach(({ seq, event: e }, i) => {
    if (e.type === 'disproved' && e.to === me) {
      out.push({
        seq,
        tone: 'good',
        headline: 'Nice! New clue',
        detail: `${name(e.by)} showed you ${card(e.card)}.${e.left ? ' (Picked for them: they left.)' : e.timedOut ? ' (Their timer picked it.)' : ''}`,
        mood: 'triumph',
        sfx: null, // the game already plays "shown" for this
        buzzed: true,
        delayMs: AFTER_SHOWN_MS,
      });
    } else if (e.type === 'disproved' && e.by === me) {
      out.push(
        e.timedOut
          ? {
              seq,
              tone: 'warn',
              headline: 'Too slow!',
              detail: `Time ran out, so ${name(e.to)} got ${card(e.card)} at random.`,
              mood: 'panic',
              sfx: 'tick',
              delayMs: AFTER_SHOWN_MS,
            }
          : {
              seq,
              tone: 'info',
              headline: 'Sent!',
              detail: `You showed ${name(e.to)} ${card(e.card)}.`,
              mood: 'smug',
              sfx: null, // the table already plays a slide for the card
              delayMs: AFTER_SHOWN_MS,
            },
      );
    } else if (e.type === 'nobodyDisproved' && e.player === me) {
      out.push({
        seq,
        tone: 'warn',
        headline: 'Nobody had it!',
        // Say what it means, as the rules do: a first game doesn't know what to make of it.
        detail: game.leakerMode
          ? 'Nobody showed a card. Each one is the answer, in your hand or face-up… unless the Leaker lied.'
          : 'Nobody could show a card. Each one is the answer, in your hand or face-up.',
        mood: 'smug',
        sfx: null, // the game already stamps it as the "nobody" dialog opens
        delayMs: 0,
      });
    } else if (e.type === 'accused' && e.player === me && !e.correct) {
      // A game-ending accusation belongs to the reveal screen, not to this sheet.
      const later = fresh.slice(i + 1);
      if (later.some(({ event: f }) => f.type === 'gameOver') || game.phase === 'GAME_OVER') return;
      const after = later.find(({ event: f }) => (f.type === 'pip' || f.type === 'lockedOut') && f.player === me)?.event;
      const locked = after ? after.type === 'lockedOut' : !!game.players.find((p) => p.id === me)?.lockedOut;
      const turns = after?.type === 'pip' ? after.turns : (game.players.find((p) => p.id === me)?.pipTurns ?? 0);
      out.push(
        locked
          ? {
              seq,
              tone: 'bad',
              headline: 'Out of guesses',
              detail: 'Wrong! No more accusations, but you still have to disprove.',
              mood: 'caught',
              sfx: null, // the game already plays "wrong" for this
              delayMs: afterAccused,
            }
          : {
              seq,
              tone: 'bad',
              headline: 'Oops! On a PIP',
              detail: turns > 1 ? `Wrong combo. You skip ${turns} turns.` : 'Wrong combo. You skip your next turn.',
              mood: 'caught',
              sfx: null, // the game already plays "wrong" for this
              delayMs: afterAccused,
            },
      );
    } else if (e.type === 'ranLogs' && e.player === me && e.category && e.attr && e.answer !== undefined) {
      const question = getCase(game.caseId)
        .categories.find((k) => k.id === e.category)
        ?.attributes.find((a) => a.id === e.attr)?.question;
      out.push({
        seq,
        tone: 'info',
        headline: e.answer ? 'Logs say YES ✓' : 'Logs say NO ✗',
        detail: question ? `“${question}”` : 'The logs answered your question.',
        mood: 'smug',
        sfx: null, // the game already plays "shown" for this
        buzzed: true,
        delayMs: 0,
      });
    } else if ((e.type === 'turnSkipped' || e.type === 'turnEnded') && e.player === me && e.reason === 'timeout') {
      out.push({
        seq,
        tone: 'warn',
        headline: 'Time’s up!',
        detail: e.type === 'turnSkipped' ? 'You took too long, so your turn was skipped.' : 'You took too long, so your turn ended.',
        mood: 'panic',
        sfx: 'tick',
        delayMs: 0,
      });
    } else if (e.type === 'turnSkipped' && e.player === me && e.reason === 'pip') {
      out.push(
        e.pipLeft
          ? {
              seq,
              tone: 'bad',
              headline: 'Still on a PIP',
              detail: `Turn skipped. ${e.pipLeft} more to go.`,
              mood: 'caught',
              sfx: 'tick',
              delayMs: 0,
            }
          : {
              seq,
              tone: 'good',
              headline: 'PIP served!',
              detail: 'That was your last skipped turn. You’re back in the game now.',
              mood: 'triumph',
              sfx: 'tick',
              delayMs: 0,
            },
      );
    } else if (e.type === 'couldNotDisprove' && e.player === me && e.lie) {
      out.push({
        seq,
        tone: 'warn',
        headline: 'Bluffed!',
        detail: 'You pretended you couldn’t disprove. Nobody knows. Yet.',
        mood: 'smug',
        sfx: 'whoosh',
        delayMs: 0,
      });
    }
  });
  return out;
}
