// Turns new log entries into personal feedback: the "Nice!" / "Oops" sheet that pops up
// from the bottom after something happens to YOU. Pure logic, no React.
import type { LogEntry, PlayerView } from '@wasnt-me/engine';
import type { AlibiMood } from '../Mascot';
import type { Sfx } from '@/lib/sound';
import { cardLabel, nameOf } from '@/lib/events';

/** How long the table's "card slides across" animation runs before the sheet should appear. */
const AFTER_SHOWN_MS = 700;
/** The table's accusation drumroll and stamp, which the wrong-accusation sheet should follow. */
const AFTER_ACCUSED_MS = 1700;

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

  fresh.forEach(({ seq, event: e }, i) => {
    if (e.type === 'disproved' && e.to === me) {
      out.push({
        seq,
        tone: 'good',
        headline: 'Nice! New clue 🔍',
        detail: `${name(e.by)} showed you ${card(e.card)}.`,
        mood: 'triumph',
        sfx: null, // the game already plays "shown" for this
        delayMs: AFTER_SHOWN_MS,
      });
    } else if (e.type === 'disproved' && e.by === me) {
      out.push(
        e.timedOut
          ? {
              seq,
              tone: 'warn',
              headline: 'Too slow! ⏰',
              detail: `Time ran out, so ${name(e.to)} got ${card(e.card)} at random.`,
              mood: 'panic',
              sfx: 'tick',
              delayMs: AFTER_SHOWN_MS,
            }
          : {
              seq,
              tone: 'info',
              headline: 'Sent! 🤝',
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
        headline: 'Nobody had it! 🤫',
        detail: 'Nobody could disprove your theory. Interesting…',
        mood: 'smug',
        sfx: 'whoosh',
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
              headline: 'Out of guesses 🔒',
              detail: 'Wrong! No more accusations, but you still have to disprove.',
              mood: 'caught',
              sfx: null, // the game already plays "wrong" for this
              delayMs: AFTER_ACCUSED_MS,
            }
          : {
              seq,
              tone: 'bad',
              headline: 'Oops! On a PIP 📎',
              detail: `Wrong combo. You skip ${turns || 'your next'} turn${turns === 1 ? '' : 's'}.`,
              mood: 'caught',
              sfx: null, // the game already plays "wrong" for this
              delayMs: AFTER_ACCUSED_MS,
            },
      );
    }
  });
  return out;
}
