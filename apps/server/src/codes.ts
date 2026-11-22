import type { Rng } from '@wasnt-me/engine';
import { ROOM_CODE_ALPHABET } from './protocol';

/**
 * Substrings that must never appear in a room code. The alphabet already has no
 * I, L or O, so this mostly covers words spelled with the remaining letters.
 */
const BLOCKED = [
  'FUCK', 'FUK', 'FCK', 'FVCK', 'PHUK', 'CUNT', 'KUNT', 'TWAT', 'WANK', 'DAMN', 'CRAP', 'PUSY', 'PUSSY', 'CUM', 'JIZ',
  'ASS', 'ARSE', 'SEX', 'XXX', 'KKK', 'NGR', 'NGA', 'NAZ', 'FAG', 'FGT', 'RAPE', 'RAPY', 'SUCK', 'DUMB', 'TARD',
  'HATE', 'KYS', 'PRCK', 'PRK', 'DCK', 'DYKE', 'HUMP', 'PUKE', 'SPUNK', 'SPERM', 'VAG', 'TWT',
  'WTF', 'STFU', 'MUFF', 'GYP', 'JAP', 'CHNK', 'SPCK', 'WHR', 'BTCH',
];

export function isBlockedCode(code: string): boolean {
  const upper = code.toUpperCase();
  return BLOCKED.some((w) => upper.includes(w));
}

/** Random 4-letter room code without look-alike letters, re-rolled until it passes the blocklist. */
export function generateRoomCode(rng: Rng): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < 4; i++) code += ROOM_CODE_ALPHABET[rng.int(ROOM_CODE_ALPHABET.length)];
    if (!isBlockedCode(code)) return code;
  }
}
