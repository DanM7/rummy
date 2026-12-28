import { describe, expect, it } from "vitest";
import { defaultGrandparentsRules } from "@rummy/rummy-rules";
import { inferPlayAction } from "./play-selection";

const rules = defaultGrandparentsRules();

describe("inferPlayAction", () => {
  it("lays a legal meld", () => {
    expect(inferPlayAction(["QH", "QD", "QS"], {}, rules)).toEqual({
      type: "LAY_MELDS",
      groups: [["QH", "QD", "QS"]],
    });
  });

  it("lays off a single card with a valid table spot", () => {
    expect(inferPlayAction(["QC"], { 1: [["QH", "QD", "QS"]] }, rules)).toEqual({
      type: "LAY_OFF",
      cardKeys: ["QC"],
    });
  });

  it("rejects a single card that cannot lay off", () => {
    expect(inferPlayAction(["2C"], { 1: [["QH", "QD", "QS"]] }, rules)).toBeNull();
  });

  it("lays off a two-card run extension onto a table meld", () => {
    expect(inferPlayAction(["2H", "3H"], { 1: [["4H", "5H", "6H"]] }, rules)).toEqual({
      type: "LAY_OFF",
      cardKeys: ["2H", "3H"],
    });
  });

  it("does not infer a multi-card lay off that does not fit", () => {
    expect(inferPlayAction(["QC", "KH"], { 1: [["QH", "QD", "QS"]] }, rules)).toBeNull();
  });
});
