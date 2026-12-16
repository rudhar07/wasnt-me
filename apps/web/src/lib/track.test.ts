import { describe, expect, it } from 'vitest';
import { arrivalFor, scrubRoomUrl, setArrival, visitSource } from './track';

describe('visit source', () => {
  it('prefers a utm_source or ref tag on the link', () => {
    expect(visitSource('?utm_source=WhatsApp&utm_medium=chat', 'https://www.google.com/', 'wasnt-me.app')).toBe('WhatsApp');
    expect(visitSource('?ref=linkedin', '', 'wasnt-me.app')).toBe('linkedin');
    expect(visitSource('?utm_source=&ref=linkedin', '', 'wasnt-me.app')).toBe('linkedin');
  });
  it("otherwise sends the referring site's host only, never its path", () => {
    expect(visitSource('', 'https://l.instagram.com/?u=https%3A%2F%2Fsecret', 'wasnt-me.app')).toBe('l.instagram.com');
  });
  it('is empty (direct) with no referrer, our own site, or an unreadable one', () => {
    expect(visitSource('', '', 'wasnt-me.app')).toBe('');
    expect(visitSource('', 'https://wasnt-me.app/KXRT', 'wasnt-me.app')).toBe('');
    expect(visitSource('', 'not a url', 'wasnt-me.app')).toBe('');
  });
});

describe('how a player reached the room', () => {
  it('takes what the landing page said', () => {
    setArrival('KXRT', 'created');
    expect(arrivalFor('KXRT', '/')).toBe('created');
    setArrival('ABCD', 'code');
    expect(arrivalFor('ABCD', '/ABCD')).toBe('code');
  });
  it("is an invite link when the room's URL is what the tab loaded, else unknown", () => {
    expect(arrivalFor('MNPQ', '/MNPQ')).toBe('invite_link');
    expect(arrivalFor('MNPQ', '/mnpq')).toBe('invite_link');
    expect(arrivalFor('MNPQ', '/')).toBe('unknown');
    expect(arrivalFor('MNPQ', null)).toBe('unknown');
  });
});

describe('Vercel analytics page addresses', () => {
  it('hide the room code', () => {
    expect(scrubRoomUrl('https://wasnt-me-game.vercel.app/KXRT')).toBe('https://wasnt-me-game.vercel.app/[room]');
    expect(scrubRoomUrl('https://wasnt-me-game.vercel.app/KXRT?utm_source=whatsapp')).toBe('https://wasnt-me-game.vercel.app/[room]?utm_source=whatsapp');
  });
  it('leave the start page alone', () => {
    expect(scrubRoomUrl('https://wasnt-me-game.vercel.app/?ref=x')).toBe('https://wasnt-me-game.vercel.app/?ref=x');
  });
  it("aren't sent for the admin page, or a page not found that may hold a room code", () => {
    for (const path of ['/admin', '/KXRT.', '/KXRT%20', '/KXRT/foo', '/xKXRT']) expect(scrubRoomUrl(`https://wasnt-me-game.vercel.app${path}`)).toBeNull();
  });
});
