import { describe, expect, it } from "vitest";
import {
  createStandardDeck,
  deserializeCard,
  serializeCard,
  shuffleCopy,
  shuffleInPlace,
  sortBySuitThenRank,
} from "./index.js";

describe("deck", () => {
  it("creates 52 unique cards", () => {
    const d = createStandardDeck();
    expect(d).toHaveLength(52);
    const keys = new Set(d.map(serializeCard));
    expect(keys.size).toBe(52);
  });
});

describe("shuffle", () => {
  it("preserves multiset with deterministic PRNG", () => {
    const deck = createStandardDeck();
    const rng = mulberry32(42);
    const shuffled = shuffleCopy(deck, rng);
    expect(shuffled).toHaveLength(52);
    expect(new Set(shuffled.map(serializeCard)).size).toBe(52);
    expect(shuffled.map(serializeCard).join()).not.toBe(deck.map(serializeCard).join());
  });

  it("mutates in place", () => {
    const deck = createStandardDeck();
    const copy = [...deck];
    shuffleInPlace(deck, () => 0.5);
    expect(deck).toHaveLength(52);
    expect(deck.some((c, i) => serializeCard(c) !== serializeCard(copy[i]))).toBe(true);
  });
});

describe("serialization", () => {
  it("roundtrips", () => {
    expect(deserializeCard("10H")).toEqual({ rank: "10", suit: "hearts" });
    expect(serializeCard({ rank: "A", suit: "spades" })).toBe("AS");
  });
});

describe("sortBySuitThenRank", () => {
  it("orders deterministically", () => {
    const cards = ["KH", "AC", "2C", "AS"].map(deserializeCard);
    const sorted = sortBySuitThenRank(cards).map(serializeCard);
    expect(sorted).toEqual(["AC", "2C", "KH", "AS"]);
  });
});

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
