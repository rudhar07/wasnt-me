// Turns new log entries into personal feedback: the "Nice!" / "Oops" sheet that pops up
// from the bottom after something happens to YOU. Pure logic, no React.
import type { LogEntry, PlayerView } from '@wasnt-me/engine';
import type { AlibiMood } from '../Mascot';
import type { Sfx } from '@/lib/sound';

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
  return out;
}
