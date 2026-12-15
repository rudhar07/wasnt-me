// The accusation moment's timings, on their own so sounds and feedback can use them without
// pulling the whole animated moment (card art, portraits, confetti) onto pages that never show it.

/** Beats of the accusation, in seconds. A shorter cut when the game has just ended, so the reveal isn't kept waiting. */
export function accusationBeats(quick: boolean, cards: number) {
  const roll = quick ? 0.15 : 0.3;
  const gap = quick ? 0.1 : 0.13;
  const stamp = roll + cards * gap + 0.1;
  // The accused cards turn their backs once the stamp has landed, one after another.
  const turn = stamp + STAMP_FALL + (quick ? 0.15 : 0.3);
  // Long enough after the stamp for the verdict and its line to read, and the cards to turn
  // away: about two seconds in all, so the next player isn't kept waiting.
  const total = stamp + (quick ? 0.45 : 1.1);
  return { roll, gap, stamp, turn, total };
}

/** How long a card takes to come down, and the stamp. */
export const CARD_FALL = 0.16;
export const STAMP_FALL = 0.16;
/** Gap between one accused card turning away and the next, and how long each takes. */
export const TURN_GAP = 0.07;
export const TURN_TIME = 0.3;
