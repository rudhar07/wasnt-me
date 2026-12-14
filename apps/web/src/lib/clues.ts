// Presentation helpers for chat clues and "Run the logs" results.
import { activeCategories, clueText, getCase, type Clue, type PlayerView } from '@wasnt-me/engine';
import type { InkName } from '@/components/icons/Ink';

const SENDER_ICON: Record<string, InkName> = {
  // Postmortem
  '@security-guard': 'shield',
  '@cleaning-crew': 'broom',
  '@ops-bot': 'robot',
  '@cofounder': 'briefcase',
  '@office-manager': 'files',
  '@on-call': 'bell',
  '@chai-bhaiya': 'coffee',
  '@grafana-alerts': 'chart',
  '@night-shift-dev': 'bug',
  // Who Ate My Maggi?
  '@warden-desk': 'key',
  '@mess-uncle': 'fire',
  '@floor-group': 'users',
  '@security-bhaiya': 'shield',
  '@cupboard-cam': 'film',
  '@lost-and-found': 'search',
  '@chai-tapri': 'coffee',
  '@mummy': 'bell',
  '@night-canteen': 'hourglass',
  // The Stolen Proof
  '@dept-admin': 'files',
  '@night-porter': 'key',
  '@grad-lounge': 'users',
  '@coffee-machine': 'coffee',
  '@preprint-bot': 'robot',
  '@security-desk': 'shield',
  '@reviewer-2': 'gavel',
  '@arxiv-alerts': 'envelope',
  '@library-ghost': 'emptyRoom',
  // Shaadi Scandal
  '@bua-ji': 'crown',
  '@family-group': 'users',
  '@dhol-wala': 'bell',
  '@tent-house': 'files',
  '@mehendi-didi': 'sparkle',
  '@bride-ki-behen': 'secret',
  '@videographer': 'film',
  '@valet-bhaiya': 'key',
  '@halwai': 'fire',
  // The Group Project
  '@canteen-bhaiya': 'coffee',
  '@xerox-uncle': 'files',
  '@drive-activity': 'robot',
  '@pg-aunty': 'key',
  '@helpful-senior': 'idea',
  '@class-group': 'users',
  '@papa': 'bell',
  '@lab-assistant': 'logs',
  '@last-year-batch': 'hourglass',
};

/** The ink icon for a chat sender's avatar square (render it with <Ink name={…} />). */
export function senderIcon(sender: string): InkName {
  return SENDER_ICON[sender] ?? 'chat';
}

/** Fake but stable timestamps for the chat ("2:03 AM"). */
export function chatTime(i: number): string {
  return `2:${String(3 + i * 7).padStart(2, '0')} AM`;
}

export function clueMessage(caseId: string, clue: Clue): string {
  return clueText(getCase(caseId), clue);
}

export interface LogQuestion {
  category: string;
  categoryLabel: string;
  attr: string;
  question: string;
  /** Short name of the trait ("had prod access"), for the dialog's YES list. */
  label: string;
}

/** The yes/no questions available this game (only active categories). */
export function logQuestions(game: PlayerView): LogQuestion[] {
  const c = getCase(game.caseId);
  return activeCategories(c, game.settings).flatMap((cat) =>
    cat.attributes.map((a) => ({ category: cat.id, categoryLabel: cat.label, attr: a.id, question: a.question, label: a.label ?? a.question })),
  );
}

export interface LogResult {
  seq: number;
  turn: number;
  question: string;
  answer: boolean;
  /** In-world flavour line for the answer. */
  detail: string;
}

/** This player's own log results (only their own view carries the answers). */
export function myLogResults(game: PlayerView): LogResult[] {
  const me = game.me?.id;
  if (!me) return [];
  const c = getCase(game.caseId);
  const out: LogResult[] = [];
  for (const entry of game.log) {
    const e = entry.event;
    if (e.type !== 'ranLogs' || e.player !== me || e.category === undefined || e.attr === undefined || e.answer === undefined) continue;
    const attr = c.categories.find((k) => k.id === e.category)?.attributes.find((a) => a.id === e.attr);
    if (!attr) continue;
    out.push({ seq: entry.seq, turn: entry.turn, question: attr.question, answer: e.answer, detail: e.answer ? attr.clue.yes : attr.clue.no });
  }
  return out;
}
