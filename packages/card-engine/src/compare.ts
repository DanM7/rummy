import type { Card, Rank } from "./card.js";

export const RANK_ORDER: readonly Rank[] = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
] as const;

/** Lexicographic rank index for sorting (Ace treated as lowest). Game rules supply their own sequencing. */
export function rankSortIndex(rank: Rank): number {
  return RANK_ORDER.indexOf(rank);
}

export function compareRanks(a: Rank, b: Rank): number {
  return rankSortIndex(a) - rankSortIndex(b);
}

/** Sort cards by suit then rank (clubs → spades, Ace low). */
export function sortBySuitThenRank(cards: Card[]): Card[] {
  const suitOrder = { clubs: 0, diamonds: 1, hearts: 2, spades: 3 };
  return [...cards].sort((x, y) => {
    const sd = suitOrder[x.suit] - suitOrder[y.suit];
    if (sd !== 0) return sd;
    return compareRanks(x.rank, y.rank);
  });
}
