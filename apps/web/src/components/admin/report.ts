// Plain-text copies of an admin row, for pasting into an issue, a chat or a note to self.

export interface ErrorReportRow {
  id: number;
  source: string;
  kind: string;
  message: string;
  stack: string | null;
  path: string | null;
  room: string | null;
  ua: string | null;
  count: number;
  first_seen: number;
  last_seen: number;
  resolved: number;
}

export interface FeedbackReportRow {
  id: number;
  created_at: number;
  category: string;
  rating: number | null;
  message: string;
  room: string | null;
  path: string | null;
  ua: string | null;
  status: string;
  note: string | null;
}

/** "2026-12-14 09:30 UTC": the same for whoever reads the copy, wherever they are. */
export function utcStamp(ms: number): string {
  return `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

function lines(rows: Array<[string, string | number | null | undefined]>): string[] {
  return rows.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => `${k}: ${v}`);
}

export function errorReport(e: ErrorReportRow): string {
  const out = [
    `Bug #${e.id}: ${e.message}`,
    ...lines([
      ['Where', `${e.source} (${e.kind})`],
      ['Seen', `${e.count} ${e.count === 1 ? 'time' : 'times'}, first ${utcStamp(e.first_seen)}, last ${utcStamp(e.last_seen)}`],
      ['Status', e.resolved ? 'resolved' : 'open'],
      ['Page', e.path],
      ['Room', e.room],
      ['Browser', e.ua],
    ]),
  ];
  if (e.stack) out.push('', 'Stack:', e.stack);
  return out.join('\n');
}

export function feedbackReport(f: FeedbackReportRow): string {
  return [
    `Feedback #${f.id} (${f.category}${f.rating ? `, rated ${f.rating}/5` : ''})`,
    f.message,
    '',
    ...lines([
      ['Sent', utcStamp(f.created_at)],
      ['Status', f.status],
      ['Page', f.path],
      ['Room', f.room],
      ['Browser', f.ua],
      ['Note', f.note],
    ]),
  ].join('\n');
}

/** Copies `text`, falling back to a hidden text box where the async clipboard isn't allowed. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const box = document.createElement('textarea');
      box.value = text;
      box.setAttribute('readonly', '');
      box.style.position = 'fixed';
      box.style.opacity = '0';
      document.body.appendChild(box);
      box.select();
      const ok = document.execCommand('copy');
      box.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
