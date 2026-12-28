import { describe, expect, it } from "vitest";
import { organizeHandKeys } from "./sort-hand";

describe("organizeHandKeys", () => {
  it("sorts by rank 2-A, then Spade Heart Diamond Club", () => {
    expect(organizeHandKeys(["10C", "5H", "QH", "5S", "5C", "5D"])).toEqual([
      "5S",
      "5H",
      "5D",
      "5C",
      "10C",
      "QH",
    ]);
  });

  it("keeps a possible heart run together instead of splitting by rank", () => {
    expect(organizeHandKeys(["7H", "8S", "8H"])).toEqual(["7H", "8H", "8S"]);
  });

  it("groups each suit run and orders leftovers by rank then suit", () => {
    expect(organizeHandKeys(["7S", "8H", "7H", "8S", "9C"])).toEqual([
      "7S",
      "8S",
      "7H",
      "8H",
      "9C",
    ]);
  });

  it("puts a low Ace under the 2, and holds Q-K-A together as a possible run", () => {
    expect(organizeHandKeys(["AS", "2S", "3S"])).toEqual(["AS", "2S", "3S"]);
    expect(organizeHandKeys(["AS", "2S", "3H"])).toEqual(["AS", "2S", "3H"]);
    expect(organizeHandKeys(["AH", "KH", "QH", "2S"])).toEqual(["2S", "QH", "KH", "AH"]);
  });

  it("parks same-rank leftovers beside a run so the set stays visible", () => {
    expect(organizeHandKeys(["9H", "10H", "9C"])).toEqual(["9C", "9H", "10H"]);
    expect(organizeHandKeys(["2C", "6C", "7D", "9H", "10H", "9C", "QS", "AD"])).toEqual([
      "2C",
      "6C",
      "7D",
      "9C",
      "9H",
      "10H",
      "QS",
      "AD",
    ]);
    expect(organizeHandKeys(["9C", "9H", "10H", "10D"])).toEqual(["9C", "9H", "10H", "10D"]);
  });
});
