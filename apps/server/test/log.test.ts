import { describe, expect, it } from 'vitest';
import { errorFields, parseClientReport } from '../src/log';

describe('client error reports', () => {
  it('keeps known fields, trims them, and strips query strings from the path', () => {
    const r = parseClientReport({
      kind: 'error',
      message: 'x'.repeat(900),
      stack: 'at foo',
      path: '/KXRT?token=secret#frag',
      ua: 'Mozilla',
      token: 'never-logged',
      name: 'Priya',
    });
    expect(r).toEqual({ kind: 'error', message: 'x'.repeat(500), stack: 'at foo', path: '/KXRT', ua: 'Mozilla' });
  });

  it('rejects junk', () => {
    expect(parseClientReport(null)).toBeNull();
    expect(parseClientReport([])).toBeNull();
    expect(parseClientReport({ kind: 'error' })).toBeNull();
    expect(parseClientReport({ message: 42 })).toBeNull();
  });

  it('summarises thrown values', () => {
    expect(errorFields(new Error('boom')).message).toBe('boom');
    expect(errorFields('plain')).toEqual({ message: 'plain' });
  });
});
