import { describe, expect, it } from "vitest";
import { defaultGrandparentsRules, validateMeldGroup } from "@rummy/rummy-rules";
import { buildSeatRoundReview, matchWinnerSeat, splitMathTotal } from "./round-review";

describe("round review breakdown", () => {
  const rules = defaultGrandparentsRules();

  it("lists plays and a math fact for sets and runs", () => {
    const queens = ["QC", "QD", "QS"];
    const run = ["4C", "5C", "6C"];
    const review = buildSeatRoundReview(
      {
        hands: [[], ["AH"], []],
        stock: [],
        discard: [],
        melds: { 0: [queens, run], 1: [], 2: [] },
        meldMetas: {
          0: [validateMeldGroup(queens, rules)!, validateMeldGroup(run, rules)!],
          1: [],
          2: [],
        },
        meldOwners: { 0: [queens.map(() => 0), run.map(() => 0)], 1: [], 2: [] },
        currentPlayer: 0,
        phase: "draw",
      },
      0,
      rules,
    );

    expect(review.playsLine).toBe("3 Qs + 456C");
    expect(review.mathLine).toBe("3x10 + 3x5 = 45");
    expect(review.total).toBe(45);
    expect(splitMathTotal(review.mathLine)).toEqual({ expression: "3x10 + 3x5 = ", total: "45" });
  });

  it("subtracts deadwood from the math fact", () => {
    const review = buildSeatRoundReview(
      {
        hands: [[], ["AH", "9C"], []],
        stock: [],
        discard: [],
        melds: { 0: [], 1: [["QC", "QD", "QS"]], 2: [] },
        meldMetas: { 0: [], 1: [validateMeldGroup(["QC", "QD", "QS"], rules)!], 2: [] },
        meldOwners: { 0: [], 1: [["QC", "QD", "QS"].map(() => 1)], 2: [] },
        currentPlayer: 0,
        phase: "draw",
      },
      1,
      rules,
    );

    expect(review.playsLine).toBe("3 Qs · held AH 9C");
    expect(review.mathLine).toBe("3x10 - 15 - 5 = 10");
    expect(review.total).toBe(10);
  });
});

describe("matchWinnerSeat", () => {
  it("keeps playing until someone reaches the winning total", () => {
    expect(matchWinnerSeat([120, 180, 90], 300)).toBeUndefined();
  });

  it("awards the game to the highest total when several players cross the target", () => {
    expect(matchWinnerSeat([310, 340, 280], 300)).toBe(1);
    expect(matchWinnerSeat([305, 290, 330], 300)).toBe(2);
  });
});
