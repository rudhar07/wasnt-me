import type { Avatar } from '@wasnt-me/engine';
import { AVATAR_COLORS, AVATAR_EMOJIS, isAvatar, sanitizeName } from '@wasnt-me/server/protocol';
import { readJson, readStorage, writeJson, writeStorage } from './storage';

const TOKEN_KEY = 'wm:token';
const PROFILE_KEY = 'wm:profile';

export interface Profile {
  name: string;
  avatar: Avatar;
}

/** Random per-browser identity. Secret: it is how the server recognises you when you reconnect. */
export function getToken(): string {
  let token = readStorage(TOKEN_KEY);
  if (!token || !/^[A-Za-z0-9-]{16,64}$/.test(token)) {
    token = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : fallbackUuid();
    writeStorage(TOKEN_KEY, token);
  }
  return token;
}

function fallbackUuid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('').replace(/(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

export function loadProfile(): Profile | null {
  const p = readJson<Profile>(PROFILE_KEY);
  if (!p || typeof p.name !== 'string' || !sanitizeName(p.name) || !isAvatar(p.avatar)) return null;
  return p;
}

export function saveProfile(p: Profile): void {
  writeJson(PROFILE_KEY, p);
}

export function randomAvatar(): Avatar {
  const r = crypto.getRandomValues(new Uint8Array(2));
  return {
    emoji: AVATAR_EMOJIS[r[0]! % AVATAR_EMOJIS.length]!,
    color: AVATAR_COLORS[r[1]! % AVATAR_COLORS.length]!,
  };
}
