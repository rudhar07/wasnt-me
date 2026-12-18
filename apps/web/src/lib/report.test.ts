import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportError } from './report';

describe('error reports', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('always fit under the server’s size cap, however long the message or stack', () => {
    const bodies: string[] = [];
    vi.stubGlobal('window', { location: { pathname: '/KXRT', protocol: 'https:', hostname: 'wasntme.example' } });
    vi.stubGlobal('navigator', { userAgent: 'x'.repeat(300) });
    vi.stubGlobal('fetch', (_url: string, init: { body: string }) => {
      bodies.push(init.body);
      return Promise.resolve();
    });
    const long = new Error('ञ'.repeat(1900)); // three bytes a letter
    long.stack = `Error: ${long.message}\n${'    at somewhere (app.js:1:1)\n'.repeat(200)}`;
    reportError('render', long);
    expect(bodies).toHaveLength(1);
    expect(new TextEncoder().encode(bodies[0]!).length).toBeLessThanOrEqual(4096);
    const sent = JSON.parse(bodies[0]!) as { message: string; stack?: string };
    expect(sent.message).toHaveLength(500);
  });
});
