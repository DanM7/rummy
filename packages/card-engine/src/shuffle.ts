import type { Card } from "./card.js";

/** In-place Fisher–Yates shuffle; mutates `deck`. Returns same reference. */
export function shuffleInPlace<T>(deck: T[], random: () => number = Math.random): T[] {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Returns a new shuffled copy (non-mutating). */
export function shuffleCopy(deck: Card[], random?: () => number): Card[] {
  return shuffleInPlace([...deck], random);
}
