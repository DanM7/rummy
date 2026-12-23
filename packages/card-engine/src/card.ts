/** Playing-card suits (generic — not game-specific). */
export type Suit = "clubs" | "diamonds" | "hearts" | "spades";

/** Standard ranks without game semantics (Ace has no high/low meaning here). */
export type Rank =
  | "A"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "J"
  | "Q"
  | "K";

export interface Card {
  suit: Suit;
  rank: Rank;
}

/** Stable serialized key for maps and APIs (e.g. `AH`, `10S`). */
export function serializeCard(card: Card): string {
  const suitLetter =
    card.suit === "clubs"
      ? "C"
      : card.suit === "diamonds"
        ? "D"
        : card.suit === "hearts"
          ? "H"
          : "S";
  return `${card.rank}${suitLetter}`;
}

/** Inverse of {@link serializeCard}. */
export function deserializeCard(key: string): Card {
  const suitLetter = key.slice(-1);
  const rankStr = key.slice(0, -1) as Rank;
  const suitMap: Record<string, Suit> = {
    C: "clubs",
    D: "diamonds",
    H: "hearts",
    S: "spades",
  };
  const suit = suitMap[suitLetter];
  if (!suit || !rankStr) throw new Error(`Invalid card key: ${key}`);
  return { suit, rank: rankStr };
}
