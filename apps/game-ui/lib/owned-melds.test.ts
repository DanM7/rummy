import { describe, expect, it } from "vitest";
import { defaultGrandparentsRules, type RoundState } from "@rummy/rummy-rules";
import { meldsOwnedBySeat } from "./owned-melds";

function roundWithLayOff(): RoundState {
  return {
    hands: [[], [], []],
    stock: [],
    discard: [],
    melds: {
      0: [],
      1: [["6H", "7H", "8H", "9H"]],
      2: [],
    },
    meldMetas: { 0: [], 1: [], 2: [] },
    meldOwners: {
      0: [],
      1: [[1, 1, 1, 0]],
      2: [],
    },
    currentPlayer: 0,
    phase: "play",
  };
}

describe("meldsOwnedBySeat", () => {
  it("keeps a lay-off on the laying player's side", () => {
    const round = roundWithLayOff();
    expect(meldsOwnedBySeat(round, 0)).toEqual([["9H"]]);
    expect(meldsOwnedBySeat(round, 1)).toEqual([["6H", "7H", "8H"]]);
  });

  it("leaves an untouched meld with its owner", () => {
    const rules = defaultGrandparentsRules();
    void rules;
    const round = roundWithLayOff();
    round.melds[1] = [["6H", "7H", "8H"]];
    round.meldOwners = { 0: [], 1: [[1, 1, 1]], 2: [] };
    expect(meldsOwnedBySeat(round, 1)).toEqual([["6H", "7H", "8H"]]);
    expect(meldsOwnedBySeat(round, 0)).toEqual([]);
  });

  it("orders a host run with the Ace under the 2 after a lay-off gap", () => {
    const rules = defaultGrandparentsRules();
    const round = roundWithLayOff();
    round.melds[2] = [["2C", "4C", "AC", "3C", "5C", "6C", "7C"]];
    round.meldOwners = {
      0: [],
      1: [[1, 1, 1, 0]],
      2: [[2, 2, 2, 2, 1, 2, 2]],
    };
    expect(meldsOwnedBySeat(round, 2, rules)).toEqual([["AC", "2C", "3C", "4C", "6C", "7C"]]);
  });

  it("keeps unrelated lay-offs as standalone groups", () => {
    const round = roundWithLayOff();
    round.melds = {
      0: [],
      1: [
        ["6H", "7H", "8H", "9H"],
        ["KC", "KD", "KS", "KH"],
      ],
      2: [],
    };
    round.meldOwners = {
      0: [],
      1: [
        [1, 1, 1, 0],
        [1, 1, 1, 0],
      ],
      2: [],
    };
    expect(meldsOwnedBySeat(round, 0)).toEqual([["9H"], ["KH"]]);
  });
});
