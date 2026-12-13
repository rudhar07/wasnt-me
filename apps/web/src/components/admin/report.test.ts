import { describe, expect, it } from 'vitest';
import { errorReport, feedbackReport, utcStamp } from './report';

const at = Date.parse('2026-12-14T09:30:12Z');

describe('admin copies', () => {
  it('stamps times in UTC to the minute', () => {
    expect(utcStamp(at)).toBe('2026-12-14 09:30 UTC');
  });

  it('copies a bug with where, how often, the page and the stack', () => {
    const text = errorReport({
      id: 7, source: 'client', kind: 'react', message: 'Cannot read x', stack: 'at a\nat b', path: '/KXRT', room: 'KXRT', ua: 'UA/1',
      count: 3, first_seen: at - 86_400_000, last_seen: at, resolved: 0,
    });
    expect(text).toBe(
      [
        'Bug #7: Cannot read x',
        'Where: client (react)',
        'Seen: 3 times, first 2026-12-13 09:30 UTC, last 2026-12-14 09:30 UTC',
        'Status: open',
        'Page: /KXRT',
        'Room: KXRT',
        'Browser: UA/1',
        '',
        'Stack:',
        'at a\nat b',
      ].join('\n'),
    );
  });

  it('leaves out what a bug or feedback does not have', () => {
    const bug = errorReport({ id: 1, source: 'server', kind: 'e', message: 'm', stack: null, path: null, room: null, ua: null, count: 1, first_seen: at, last_seen: at, resolved: 1 });
    expect(bug).not.toMatch(/Page|Room|Browser|Stack/);
    expect(bug).toContain('Seen: 1 time,');
    expect(bug).toContain('Status: resolved');
    const fb = feedbackReport({ id: 2, created_at: at, category: 'bug', rating: 4, message: 'Timer froze', room: null, path: '/', ua: null, status: 'new', note: null });
    expect(fb).toBe(['Feedback #2 (bug, rated 4/5)', 'Timer froze', '', 'Sent: 2026-12-14 09:30 UTC', 'Status: new', 'Page: /'].join('\n'));
  });
});
