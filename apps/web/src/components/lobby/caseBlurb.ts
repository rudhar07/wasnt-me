import type { Case } from '@wasnt-me/engine';

/** A one-line hook per case for the lobby hero. Cases without one fall back to their story. */
const TAGLINES: Record<string, string> = {
  maggi: 'The last packet of Maggi vanished from your cupboard. Somebody in this hostel did it.',
  postmortem: 'Someone took down prod at 2 AM, the night before demo day.',
  'stolen-proof': 'A famous handwritten proof vanished the night before the big conference.',
  shaadi: 'Somebody ruined the five-tier wedding cake, and four hundred guests saw nothing.',
  'group-project': 'The final presentation got deleted hours before the noon submission. Someone in the group did it.',
};

export function caseTagline(c: Case): string {
  return TAGLINES[c.id] ?? c.story;
}
