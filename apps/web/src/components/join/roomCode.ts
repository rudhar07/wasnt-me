import { ROOM_CODE_ALPHABET, ROOM_CODE_RE } from '@wasnt-me/server/protocol';

/**
 * The room code in pasted text: an invite link (a site with the code as its whole path), or
 * else the last word written in capitals like a code (the invite message on its own, when the
 * app it was shared to dropped the link), or the code alone in any case. Ordinary text such as
 * "Some text" gives null, so the paste isn't turned into a code nobody meant ("TEXT").
 */
export function codeFromPaste(text: string): string | null {
  const tokens = text.trim().split(/\s+/).reverse();
  for (const token of tokens) {
    // A link at the end of a sentence or in brackets: "…/KXRT." or "(…/KXRT)".
    const link = token.replace(/^[^\w]+/, '').replace(/[^\w/]+$/, '');
    const seg = link.match(/^(?:https?:\/\/)?[^/\s]+\/([A-Za-z]{4})\/?(?:[?#]\S*)?$/)?.[1]?.toUpperCase();
    if (seg && ROOM_CODE_RE.test(seg)) return seg;
  }
  for (const token of tokens) {
    if (token.includes('/')) continue;
    const word = token.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
    const looksLikeCode = tokens.length === 1 || word === word.toUpperCase();
    if (looksLikeCode && ROOM_CODE_RE.test(word.toUpperCase())) return word.toUpperCase();
  }
  return null;
}

/**
 * What the code box holds after an edit left `raw` in it (`prev` is what it held before). Phone
 * keyboards put a copied link in as if it were typed, with no paste event, so a whole link or
 * message can arrive here: its code is taken out. Null means the text had no code in it.
 */
export function codeFromInput(raw: string, prev: string): string | null {
  const letters = raw
    .toUpperCase()
    .split('')
    .filter((ch) => ROOM_CODE_ALPHABET.includes(ch))
    .join('');
  if (raw.length <= 4) return letters;
  const added = raw.startsWith(prev) ? raw.slice(prev.length) : raw;
  const found = codeFromPaste(added) ?? codeFromPaste(raw);
  if (found) return found;
  // Spelled out with gaps ("k x r t"), or one key too many after a full code.
  if (letters.length <= 4 && !raw.includes('/')) return letters;
  return added.length === 1 ? letters.slice(0, 4) : null;
}
