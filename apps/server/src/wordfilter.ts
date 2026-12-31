// A small word filter for chat lines and player names: strong swearing and slurs, in English and
// in Hindi / Hinglish written in Latin letters, are masked with bullets (same length) before a line
// is stored or sent to anyone. It's a backstop, not a moderator: it catches the common words and
// the easy dodges (capitals, stretched letters, f4g / a$$ / 5h1t, accents), and leaves the rest
// to Mute and Report on the page.
//
// It never matches inside a word, only whole words or (for a few roots) the start of one, so
// "class", "assassin", "Scunthorpe", "shiitake", "cocktail", "Gandhi" and "chutney" stay as typed.
//
// Judgement calls, on purpose:
// - "dick" alone is left (it's a given name, Dick); "dickhead" is masked.
// - "cock" alone is left (a rooster, and surnames); "cocksucker" is masked.
// - "chink" is left ("a chink in the armour"); "randi" is masked even though Randi is a Western
//   given name, because in Hindi it's one of the strongest insults and this table plays in India.
// - Short initialisms ("mc", "bc") are left: too many innocent meanings (an MC, BC as in years).
//   "bsdk", "bkl" and "mkc" have none and are masked.
// - "lund" is masked though Lund is a Swedish town and surname, for the same reason.
// - "fuk" is masked only as a whole word: Fukuoka and the name Fuki stay.
// - "chod" alone is left: it's the common misspelling of "chhod" (leave it), as in "chod do".

/**
 * Roots masked as a whole word, with an optional plural "s" / "es" (so "assess" stays). Written in plain lowercase;
 * a doubled letter here must be doubled (or more) in the text, a single one may be stretched.
 */
const WHOLE = [
  // English
  'ass', 'shit', 'shite', 'fuk', 'fuks', 'fack', 'facks', 'bastard', 'twat', 'pussy', 'pussie', 'cunt', 'whore', 'slut', 'wanker', 'wank',
  'jackass', 'dumbass', 'fatass', 'bullshit', 'horseshit', 'dipshit',
  // Slurs
  'nigger', 'nigga', 'niggaz', 'fag', 'faggot', 'fagot', 'retard', 'retarded', 'tranny', 'trannie',
  'spic', 'kike', 'paki', 'coon', 'gook', 'wetback',
  // Hindi / Hinglish
  'chut', 'chutiya', 'chutia', 'gaand', 'gand', 'gandu', 'gaandu', 'lund', 'lauda', 'lawda', 'lavda',
  'laude', 'lawde', 'lavde', 'lodu', 'randi', 'randwa', 'harami', 'haramkhor', 'kutiya', 'kuttiya',
  'chodu', 'bsdk', 'bkl', 'mkc', 'jhant', 'jhaant', 'jhantu', 'jhaantu',
];

/** Roots masked at the start of a word, whatever follows (fucking, motherfucker, bhosdike…). */
const PREFIX = [
  // English
  'fuck', 'fukk', 'fukin', 'fuker', 'fackin', 'facker', 'fck', 'motherfuck', 'muthafuck', 'cunt', 'bitch', 'asshole', 'arsehole', 'shitt',
  'shithead', 'shithole', 'shitface', 'shitbag', 'dickhead', 'cocksuck', 'whore', 'slutt', 'wanking',
  'faggot', 'nigger', 'retard',
  // Hindi / Hinglish
  'madarchod', 'maderchod', 'madarchood', 'behenchod', 'behanchod', 'bhenchod', 'bhanchod', 'benchod',
  'bhencho', 'bhosdi', 'bhosad', 'bhosda', 'bhosri', 'chutiy', 'chootiy', 'chutiye', 'choot', 'haramz',
  'haraamz', 'randib', 'randikh', 'gaandu', 'lavdu', 'lawdu',
];

/** Whole words that a prefix above would catch but are innocent. */
const ALLOWED = new Set(['retardant', 'retardants']);

const LEET: Record<string, string> = { '4': 'a', '@': 'a', '3': 'e', '0': 'o', '$': 's', '5': 's', '7': 't' };

/** A root as a pattern: each run of one letter may be stretched, but not shortened. */
function stretchy(root: string): string {
  return root.replace(/(.)\1*/g, (run, c: string) => (run.length === 1 ? `${c}+` : `${c}{${run.length},}`));
}

const WHOLE_RE = new RegExp(`^(?:${WHOLE.map(stretchy).join('|')})(?:e?s)?$`);
const PREFIX_RE = new RegExp(`^(?:${PREFIX.map(stretchy).join('|')})`);

/** A run of letters (with their accents), digits and the stand-ins people use for letters. */
const WORD = /[\p{L}\p{M}\p{N}@$]+/gu;

/** Lowercase, accents off, look-alike digits and symbols as letters. `one` is what "1" stands for. */
function plain(word: string, one: 'i' | 'l'): string {
  return word
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[0-9@$]/g, (c) => (c === '1' ? one : (LEET[c] ?? c)));
}

/** True if this one word (no spaces) is on the list. */
export function isBadWord(word: string): boolean {
  for (const one of ['i', 'l'] as const) {
    const w = plain(word, one);
    if (ALLOWED.has(w)) continue;
    if (WHOLE_RE.test(w) || PREFIX_RE.test(w)) return true;
  }
  return false;
}

/** The text with each listed word replaced by bullets, one per character, so its length stays. */
export function maskProfanity(text: string): string {
  return text.replace(WORD, (word) => (isBadWord(word) ? '•'.repeat(Array.from(word).length) : word));
}
