// The accusation moment's timings, on their own so sounds and feedback can use them without
// pulling the whole animated moment (card art, portraits, confetti) onto pages that never show it.

/** Beats of the accusation, in seconds. A shorter cut when the game has just ended, so the reveal isn't kept waiting. */
export function accusationBeats(quick: boolean, cards: number) {
  const roll = quick ? 0.15 : 0.35;
  const gap = quick ? 0.1 : 0.15;
  const stamp = roll + cards * gap + 0.1;
  // Long enough after the stamp for the verdict to read and a wrong one's head-shake to finish.
  const total = stamp + (quick ? 0.45 : 0.7);
  return { roll, gap, stamp, total };
}

/** How long a card takes to come down, and the stamp. */
export const CARD_FALL = 0.16;
export const STAMP_FALL = 0.16;
