// What Alibi says on the game screen. Short, easy English with a little Hinglish, several
// variants per situation so it doesn't repeat itself. "{name}" is filled in with a player name.

export type Situation =
  | 'myTurn'
  | 'hurry'
  | 'clue'
  | 'nobody'
  | 'wrong'
  | 'solved'
  | 'othersTurn'
  | 'othersWrong'
  | 'waiting'
  | 'tap';

export const LINES: Record<Situation, string[]> = {
  myTurn: ['Your move, detective!', 'Chalo, theory banao!', 'Your turn! Dimaag lagao 🧠', 'Showtime, jasoos! 🔎', 'Go go go!'],
  hurry: ['Jaldi! ⏰', 'Jaldi karo! ⏰', 'Hurry, hurry! 😰', 'Tick tock! ⏰'],
  clue: ['Ooh, a clue!', 'Ek clue mila! 🃏', 'Nice! Note it down 📓', 'Saboot! 🔍'],
  nobody: ['Nobody?! 😱', 'Arre! Nobody had it!', 'Nobody? Interesting… 👀'],
  wrong: ['Oops… not that 😬', 'Galat ho gaya 😵', 'Arre yaar… 🙈', 'Ouch. Next time!'],
  solved: ['I think you cracked it! Accuse karo!', 'One card left each… accuse! ☝️', 'Case solved? Accuse karo! 🕵️'],
  othersTurn: ['{name} is up 🤨', 'Watch {name} closely 👀', 'Suspicious… 🧐', 'Main toh innocent hoon 😇'],
  othersWrong: ['Galat! 😏', 'Ha! Wrong guess 😏', 'One less suspect 😼'],
  waiting: ['Kaun hoga? 🤔', 'Who did it? 🤔', 'Still waiting… ☕', 'Kab tak? 😴'],
  tap: ['Wasn’t me! 🙌', 'Hehe, that tickles!', 'Main nahi tha! 🙅', 'Focus, detective! 🔎', 'Crumbs? What crumbs? 🍪', 'Check your notebook 📓'],
};

const last = new Map<Situation, string>();

/** A random line for the situation, never the same one twice in a row. */
export function pickLine(situation: Situation, name?: string): string {
  const options = LINES[situation];
  const prev = last.get(situation);
  const pool = options.length > 1 ? options.filter((l) => l !== prev) : options;
  const line = pool[Math.floor(Math.random() * pool.length)]!;
  last.set(situation, line);
  return line.replace('{name}', name ?? 'Someone');
}
