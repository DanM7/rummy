import { describe, expect, it } from "vitest";
import { defaultGrandparentsRules } from "@rummy/rummy-rules";
import { findHintPlays, hintHighlights } from "./hint-plays";

const rules = defaultGrandparentsRules();

describe("findHintPlays", () => {
  it("finds a meld already in hand", () => {
    const result = findHintPlays({
      hand: ["7H", "7D", "7S", "2C"],
      discard: [],
      melds: {},
      rules,
      phase: "play",
    });
    expect(result.highlightDraw).toBe(false);
    expect(result.highlightDiscard).toBe(false);
    expect(result.plays).toHaveLength(1);
    expect(result.plays[0]?.handKeys.sort()).toEqual(["7D", "7H", "7S"]);
  });

  it("finds a run already in hand", () => {
    const result = findHintPlays({
      hand: ["5S", "6S", "7S", "KD"],
      discard: [],
      melds: {},
      rules,
      phase: "draw",
    });
    expect(result.plays[0]?.handKeys.sort()).toEqual(["5S", "6S", "7S"]);
  });

  it("highlights three matching discards as a play", () => {
    const result = findHintPlays({
      hand: ["2C", "9H"],
      discard: ["7H", "7D", "7S"],
      melds: {},
      rules,
      phase: "draw",
    });
    expect(result.plays).toHaveLength(1);
    expect(result.plays[0]?.discardKeys.sort()).toEqual(["7D", "7H", "7S"]);
    expect(result.plays[0]?.handKeys).toEqual([]);
  });

  it("highlights discard cards plus a matching hand card", () => {
    const result = findHintPlays({
      hand: ["7C", "2H", "9D"],
      discard: ["7H", "7D"],
      melds: {},
      rules,
      phase: "draw",
    });
    expect(result.plays).toHaveLength(1);
    expect(result.plays[0]?.handKeys).toEqual(["7C"]);
    expect(result.plays[0]?.discardKeys.sort()).toEqual(["7D", "7H"]);
  });

  it("assigns separate colors to separate plays", () => {
    const result = findHintPlays({
      hand: ["5S", "6S", "7S", "9H", "9D", "9C"],
      discard: [],
      melds: {},
      rules,
      phase: "play",
    });
    expect(result.plays).toHaveLength(2);
    const highlights = hintHighlights(result);
    expect(highlights.hand["9H"]).toBe("orange");
    expect(highlights.hand["5S"]).toBe("purple");
  });

  it("asks to draw when no play is available", () => {
    const result = findHintPlays({
      hand: ["2C", "9H", "KD"],
      discard: ["5S"],
      melds: {},
      rules,
      phase: "draw",
    });
    expect(result.plays).toHaveLength(0);
    expect(result.highlightDraw).toBe(true);
    expect(result.highlightDiscard).toBe(false);
  });

  it("asks to discard when no play is available during the play phase", () => {
    const result = findHintPlays({
      hand: ["2C", "9H", "KD"],
      discard: ["5S"],
      melds: {},
      rules,
      phase: "play",
    });
    expect(result.plays).toHaveLength(0);
    expect(result.highlightDraw).toBe(false);
    expect(result.highlightDiscard).toBe(true);
    expect(hintHighlights(result).discardButton).toBe(true);
  });

  it("finds a lay-off onto a table meld", () => {
    const result = findHintPlays({
      hand: ["QC", "2H"],
      discard: [],
      melds: { 1: [["QH", "QD", "QS"]] },
      rules,
      phase: "play",
    });
    expect(result.plays[0]?.handKeys).toEqual(["QC"]);
  });

  it("finds a two-card lay-off onto a table run", () => {
    const result = findHintPlays({
      hand: ["2H", "3H", "9C"],
      discard: [],
      melds: { 1: [["4H", "5H", "6H"]] },
      rules,
      phase: "play",
    });
    expect(result.plays[0]?.handKeys.sort()).toEqual(["2H", "3H"]);
  });

  it("does not treat buried discard cards as takeable when deep pickup is off", () => {
    const shallow = {
      ...rules,
      turn: { ...rules.turn, discardDeepPickupContract: false },
    };
    const result = findHintPlays({
      hand: ["2C"],
      discard: ["7H", "7D", "7S"],
      melds: {},
      rules: shallow,
      phase: "draw",
    });
    expect(result.plays).toHaveLength(0);
    expect(result.highlightDraw).toBe(true);
    expect(result.highlightDiscard).toBe(false);
  });
});
