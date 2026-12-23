import type { Card, Suit } from "./card.js";
import { RANK_ORDER } from "./compare.js";

/** Full standard 52-card deck (unordered). */
export function createStandardDeck(): Card[] {
  const suits: Suit[] = ["clubs", "diamonds", "hearts", "spades"];
  const deck: Card[] = [];
  for (const suit of suits) {
    for (const rank of RANK_ORDER) {
      deck.push({ suit, rank });
    }
  }
  return deck;
}
