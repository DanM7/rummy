import { describe, expect, it } from "vitest";
import {
  ACTION_BTN_HAND_GAP,
  ACTION_BTN_HEIGHT,
  actionButtonTop,
  computeDrawRowShift,
  layoutPlayerMelds,
  layoutSeatMelds,
  selectedHandTop,
} from "./table-layout";

describe("action buttons", () => {
  it("sit just above a selected hand card", () => {
    const handTop = 1048;
    const top = actionButtonTop(handTop);
    expect(top + ACTION_BTN_HEIGHT + ACTION_BTN_HAND_GAP).toBe(selectedHandTop(handTop));
    expect(top).toBeGreaterThan(930);
  });
});

describe("layoutSeatMelds", () => {
  it("reports the bottom of the lowest opponent row", () => {
    const box = [414, 430, 618, 616] as const;
    const oneRow = layoutSeatMelds([["JH", "JD", "JS"]], box, "right", 756);
    const threeRows = layoutSeatMelds(
      [
        ["JH", "JD", "JS"],
        ["3S", "4S", "5S"],
        ["3H", "4H", "5H"],
        ["AC", "2C", "3C"],
        ["10C", "6C", "7C"],
        ["8C", "KS", "KC"],
      ],
      box,
      "right",
      756,
    );
    expect(oneRow.bottom).toBeGreaterThan(430);
    expect(threeRows.bottom).toBeGreaterThan(oneRow.bottom);
    expect(threeRows.bottom).toBeGreaterThan(592);
  });
});

describe("layoutPlayerMelds", () => {
  it("keeps a single row on the near edge of the player area", () => {
    const area = [8, 780, 748, 936] as const;
    const layout = layoutPlayerMelds([["5C", "2S", "AS", "9C"]], area);
    expect(layout.bottom).toBe(936);
    expect(layout.top).toBeGreaterThan(780);
  });
});

describe("computeDrawRowShift", () => {
  it("stays put when opponent melds clear the discard pile", () => {
    expect(
      computeDrawRowShift({
        opponentBottom: 560,
        discardTop: 592,
        discardBottom: 724,
        playerTop: 860,
      }),
    ).toBe(0);
  });

  it("shifts down when opponents overlap and the player has room", () => {
    expect(
      computeDrawRowShift({
        opponentBottom: 639,
        discardTop: 592,
        discardBottom: 724,
        playerTop: 860,
      }),
    ).toBe(55);
  });

  it("does not slide into the player's melds", () => {
    expect(
      computeDrawRowShift({
        opponentBottom: 700,
        discardTop: 592,
        discardBottom: 724,
        playerTop: 780,
      }),
    ).toBe(48);
  });
});
