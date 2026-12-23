import { describe, expect, it } from "vitest";
import {
  createInitialGame,
  defaultGrandparentsRules,
  reduceGame,
} from "@rummy/rummy-rules";
import { newlyLaidMeldPoints } from "./table-talk";

function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("newlyLaidMeldPoints", () => {
  it("counts face-card sets at 30 points", () => {
    const rules = defaultGrandparentsRules();
    let game = createInitialGame(rules, seededRng(1));
    const seat = 1;
    game = {
      ...game,
      round: {
        ...game.round,
        currentPlayer: seat,
        phase: "play",
        hands: game.round.hands.map((hand, i) =>
          i === seat ? ["QH", "QD", "QS", "2C"] : hand,
        ),
      },
    };
    const after = reduceGame(game, { type: "LAY_MELDS", groups: [["QH", "QD", "QS"]] });
    expect(newlyLaidMeldPoints(game, after, seat)).toBe(30);
  });

  it("counts a short numeric set below the groan threshold", () => {
    const rules = defaultGrandparentsRules();
    let game = createInitialGame(rules, seededRng(1));
    const seat = 1;
    game = {
      ...game,
      round: {
        ...game.round,
        currentPlayer: seat,
        phase: "play",
        hands: game.round.hands.map((hand, i) =>
          i === seat ? ["5H", "5D", "5S", "2C"] : hand,
        ),
      },
    };
    const after = reduceGame(game, { type: "LAY_MELDS", groups: [["5H", "5D", "5S"]] });
    expect(newlyLaidMeldPoints(game, after, seat)).toBe(15);
  });
});
