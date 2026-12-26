import { describe, expect, it } from "vitest";
import { createInitialGame, defaultGrandparentsRules } from "@rummy/rummy-rules";
import { isCachedGameState } from "./game-cache";

describe("game cache", () => {
  it("accepts a complete persisted table", () => {
    const rules = defaultGrandparentsRules();
    expect(
      isCachedGameState({
        rules,
        game: createInitialGame(rules, () => 0.2),
        winningScore: 300,
        roundReview: { open: false, awaitingReview: false, scores: [0, 0, 0], seats: [] },
        personas: [],
        history: [],
        dialogue: {},
        chat: [],
        opponentSpeed: 2,
        tableActive: true,
        openingPlayAnnounced: false,
      }),
    ).toBe(true);
  });

  it("rejects a truncated or empty blob", () => {
    expect(isCachedGameState(null)).toBe(false);
    expect(isCachedGameState({ tableActive: true })).toBe(false);
  });
});
