import { activeCategories, type Case, type Settings } from '@wasnt-me/engine';

/** A one-line hook per case for the lobby hero. Cases without one fall back to their story. */
const TAGLINES: Record<string, string> = {
  maggi: 'The last packet of Maggi vanished overnight. Somebody in this hostel did it.',
  postmortem: 'Someone took down prod at 2 AM, the night before demo day.',
  'stolen-proof': 'A famous handwritten proof vanished the night before the big conference.',
};

export function caseTagline(c: Case): string {
  return TAGLINES[c.id] ?? c.story;
}

/** How to play in three short lines, naming the categories this room actually plays with. */
export function caseSteps(c: Case, settings: Pick<Settings, 'includeOptional'>): string[] {
  const labels = activeCategories(c, settings).map((cat) => cat.label);
  return [`Make a theory: ${labels.join(', ')}`, 'Others secretly show you a card', 'Name every hidden card first to win'];
}
