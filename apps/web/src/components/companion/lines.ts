// What Alibi says on the game screen. Short, easy English with a little Hinglish, several
// variants per situation so it doesn't repeat itself. "{name}" is filled in with a player name.

export type Situation =
  | 'myTurn'
  | 'hurry'
  | 'clue'
  | 'bigClue'
  | 'nobody'
  | 'wrong'
  | 'solved'
  | 'othersTurn'
  | 'othersWrong'
  | 'waiting'
  | 'tap'
  | 'accuse'
  | 'stamping'
  | 'pass'
  | 'bluff'
  | 'sly'
  | 'shown'
  | 'timedOut';

export const LINES: Record<Situation, string[]> = {
  myTurn: ['Your move, detective!', 'Chalo, theory banao!', 'Your turn! Dimaag lagao', 'Showtime, jasoos!', 'Go go go!'],
  hurry: ['Jaldi!', 'Jaldi karo!', 'Hurry, hurry!', 'Tick tock!'],
  clue: ['Ooh, a clue!', 'Ek clue mila!', 'Nice! Note it down', 'Saboot!'],
  // A card that leaves its row nearly cracked. Still only what the notes say, never "it's them".
  bigClue: ['Yesss! Almost there!', 'Bada clue, boss!', 'Ho gaya almost!', 'That row is nearly done!', 'Shabaash, jasoos!'],
  nobody: ['Nobody?!', 'Arre! Nobody had it!', 'Nobody? Interesting…'],
  wrong: ['Oops… not that', 'Galat ho gaya', 'Arre yaar…', 'Ouch. Next time!', 'Dil toot gaya…', 'Hai re kismat…'],
  // Only what the notes say: they can still be wrong, so never "it's definitely them".
  solved: ['Bas, ho gaya? Accuse kar!', 'I think you cracked it! Accuse karo!', 'One card left each… accuse!', 'Case solved? Accuse karo!', 'Notes say one answer. Pakka?'],
  othersTurn: ['{name} is up', 'Watch {name} closely', 'Suspicious…', 'Main toh innocent hoon'],
  othersWrong: ['Galat!', 'Ha! Wrong guess', 'Not that combo, then', 'Oof, {name}…', 'Ouch! Bechara {name}', 'Arre {name}, nahi yaar'],
  waiting: ['Kaun hoga?', 'Who did it?', 'Still waiting…', 'Kab tak?'],
  tap: ['Wasn’t me!', 'Hehe, that tickles!', 'Main nahi tha!', 'Focus, detective!', 'Crumbs? What crumbs?', 'Check your notebook'],
  accuse: ['Gulp… you sure?', 'Point of no return…', 'Pakka? Sure-sure?', 'My palms are sweating'],
  stamping: ['Aaaah!', 'No going back!', 'Here it comes…'],
  pass: ['Nothing from {name}? Hmm…', '{name} had nothing. Interesting…', '{name} passes. Noted.'],
  bluff: ['{name} passed… or did they?', 'Nothing, {name}? Sure, sure…', 'Hmm. Could be a bluff…'],
  shown: ['Shh… our secret', 'Poker face, detective', 'Sent! Act natural', 'Hehe, only they saw that'],
  timedOut: ['Time’s up! Soye the kya?', 'Arre, too slow!', 'Clock won that one…', 'Next time, jaldi!'],
  sly: ['{name} is checking the logs…', 'What is {name} up to?', 'Sneaky, {name}…'],
};

const last = new Map<Situation, string>();

/** A random line for the situation, never the same one twice in a row. */
export function pickLine(situation: Situation, name?: string): string {
  const options = LINES[situation];
  const prev = last.get(situation);
  const pool = options.length > 1 ? options.filter((l) => l !== prev) : options;
  const line = pool[Math.floor(Math.random() * pool.length)]!;
  last.set(situation, line);
  // A function, so a name with $& or $' in it goes in as typed, not as a replace pattern.
  return line.replace('{name}', () => name ?? 'Someone');
}
