// Reporting a player from the room chat: sent through the feedback inbox as a 'report', naming
// who's reported and carrying the room's last few lines so whoever reads it can see what was said.
import type { ChatLine } from '@wasnt-me/server/protocol';
import { serverConfig } from '@/lib/config';

/** Chat lines sent along with a report. */
export const REPORT_CONTEXT_LINES = 10;
/** The feedback inbox keeps this many characters of a message. */
const MESSAGE_MAX = 2000;
/** Each line of context is cut to this, so ten of them and the heading always fit. */
const LINE_MAX = 160;

/**
 * The report's text: who, then the latest lines of the chat (anyone's, muted or not), the
 * reported player's marked with ">" so they stand out. Never the reporter's own name.
 */
export function reportMessage(reported: { id: string; name: string }, lines: readonly ChatLine[]): string {
  const recent = lines.slice(-REPORT_CONTEXT_LINES);
  const said = recent.filter((l) => l.from === reported.id).length;
  const head = [
    `Chat report: player "${reported.name}" (id ${reported.id})`,
    `${said} of the last ${recent.length} chat line${recent.length === 1 ? '' : 's'} are theirs (marked >).`,
    '',
  ];
  const body = recent.map((l) => {
    const text = Array.from(l.text);
    const cut = text.length > LINE_MAX ? `${text.slice(0, LINE_MAX - 1).join('')}…` : l.text;
    return `${l.from === reported.id ? '>' : ' '} ${l.name}: ${cut}`;
  });
  return Array.from([...head, ...body].join('\n')).slice(0, MESSAGE_MAX).join('');
}

/** Send a report. Throws with words to show if it didn't go. */
export async function sendReport(room: string, reported: { id: string; name: string }, lines: readonly ChatLine[]): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${serverConfig().httpOrigin}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'report', message: reportMessage(reported, lines), room, path: window.location.pathname }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error('Can’t reach the server right now.');
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? 'Could not send the report.');
  }
}
