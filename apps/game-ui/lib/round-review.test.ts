import { describe, expect, it } from "vitest";
import { defaultGrandparentsRules, validateMeldGroup } from "@rummy/rummy-rules";
import { buildSeatRoundReview, matchWinnerSeat, padColumnHeader, padRunningTab, roundScoresFromLog, splitMathTotal } from "./round-review";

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

describe("padRunningTab", () => {
  it("shows only the round score on the first hand", () => {
    expect(padRunningTab([20])).toEqual([{ text: "20", ruled: false }]);
  });

  it("keeps every round on the running tab", () => {
    expect(padRunningTab([20, 45])).toEqual([
      { text: "20", ruled: false },
      { text: "+45", ruled: false },
      { text: "65", ruled: true },
    ]);
    expect(padRunningTab([20, 45, 35])).toEqual([
      { text: "20", ruled: false },
      { text: "+45", ruled: false },
      { text: "65", ruled: true },
      { text: "+35", ruled: false },
      { text: "100", ruled: true },
    ]);
  });

  it("writes a minus when a later round score is negative", () => {
    expect(padRunningTab([65, -10])).toEqual([
      { text: "65", ruled: false },
      { text: "-10", ruled: false },
      { text: "55", ruled: true },
    ]);
  });
});

describe("roundScoresFromLog", () => {
  it("reads every scored round from the match log", () => {
    expect(
      roundScoresFromLog(
        ["Round dealt.", "Round scored: 20, 40, 65", "Round dealt.", "Round scored: 50, -25, 25"],
        3,
      ),
    ).toEqual([
      [20, 40, 65],
      [50, -25, 25],
    ]);
  });
});

describe("padColumnHeader", () => {
  it("uses the first letter of the player name", () => {
    expect(padColumnHeader("Danny")).toBe("D");
    expect(padColumnHeader("Shirley")).toBe("S");
    expect(padColumnHeader("Jim")).toBe("J");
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
