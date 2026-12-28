import { describe, expect, it } from "vitest";
import {
  RUN_MELD_STEP,
  SET_MELD_STEP,
  centerOutSlotOrder,
  meldRowWidth,
  packSeatMeldColumns,
  placePlayerMeldGroups,
} from "./meld-placement";

describe("centerOutSlotOrder", () => {
  it("fills center, then left, then right", () => {
    expect(centerOutSlotOrder(5)).toEqual([0, -1, 1, -2, 2]);
  });
});

describe("meldRowWidth", () => {
  it("packs sets tightly enough to read suits", () => {
    expect(meldRowWidth(["8C", "8D", "8H"], 50, 400)).toBe(50 + 2 * 50 * SET_MELD_STEP);
  });

  it("packs runs so only the corner index stays visible", () => {
    expect(meldRowWidth(["4H", "5H", "6H", "7H"], 50, 400)).toBe(50 + 3 * 50 * RUN_MELD_STEP);
    expect(meldRowWidth(["4H", "5H", "6H", "7H"], 50, 400)).toBeLessThan(
      meldRowWidth(["8C", "8D", "8H", "8S"], 50, 400),
    );
  });
});

describe("placePlayerMeldGroups", () => {
  it("centers the first group on the row closest to the player", () => {
    const placed = placePlayerMeldGroups([{ keys: ["AH"], width: 50 }], 400, 140, 70);
    expect(placed).toHaveLength(1);
    expect(placed[0]?.x).toBe(175);
    expect(placed[0]?.y).toBe(70);
  });

  it("puts the second group left and the third group right of center", () => {
    const placed = placePlayerMeldGroups(
      [
        { keys: ["1"], width: 40 },
        { keys: ["2"], width: 40 },
        { keys: ["3"], width: 40 },
      ],
      400,
      140,
      70,
      10,
    );
    const byKey = Object.fromEntries(placed.map((group) => [group.keys[0], group]));
    expect(byKey["2"]!.x).toBeLessThan(byKey["1"]!.x);
    expect(byKey["3"]!.x).toBeGreaterThan(byKey["1"]!.x);
    expect(byKey["1"]!.y).toBe(70);
  });
});

describe("packSeatMeldColumns", () => {
  it("puts the second meld in a second column before starting a new row", () => {
    const placed = packSeatMeldColumns(
      [
        { keys: ["1"], width: 40 },
        { keys: ["2"], width: 40 },
        { keys: ["3"], width: 40 },
      ],
      70,
      "right",
      10,
    );
    expect(placed[0]).toMatchObject({ x: 0, y: 0 });
    expect(placed[1]).toMatchObject({ x: 50, y: 0 });
    expect(placed[2]).toMatchObject({ x: 0, y: 80 });
  });

  it("grows Shirley melds left so the extra column can leave the table", () => {
    const placed = packSeatMeldColumns(
      [
        { keys: ["1"], width: 40 },
        { keys: ["2"], width: 40 },
      ],
      70,
      "left",
      10,
    );
    expect(placed[0]).toMatchObject({ x: 0, y: 0 });
    expect(placed[1]).toMatchObject({ x: -50, y: 0 });
  });
});
