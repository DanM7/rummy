import { describe, expect, it } from "vitest";
import {
  defaultGrandparentsRules,
  mergeRules,
  orderMeldKeysForDisplay,
  validateRun,
  validateSet,
  scoreRoundForSeat,
  createInitialGame,
  dealRound,
  findLayOffTarget,
  reduceGame,
  validateMeldGroup,
} from "./index.js";
import type { GameState } from "./game-types.js";

describe("rules config", () => {
  it("defaults match grandparents edition knobs", () => {
    const r = defaultGrandparentsRules();
    expect(r.players.seatCount).toBe(3);
    expect(r.turn.allowDiscardImmediatelyAfterPickup).toBe(true);
    expect(r.turn.discardDeepPickupContract).toBe(true);
    expect(r.scoring.ace.lowRunMeldPointsPerAce).toBe(5);
    expect(r.scoring.ace.highRunMeldPointsPerAce).toBe(15);
  });

  it("mergeRules overlays nested ace settings", () => {
    const base = defaultGrandparentsRules();
    const next = mergeRules(base, {
      scoring: { ace: { unmeldedPenaltyPerAce: 20 } },
    });
    expect(next.scoring.ace.unmeldedPenaltyPerAce).toBe(20);
    expect(next.scoring.ace.lowRunMeldPointsPerAce).toBe(5);
  });
});

describe("deal round", () => {
  it("deals seven cards to each seat and flips one card to start the discard pile", () => {
    const rules = defaultGrandparentsRules();
    const round = dealRound(rules, () => 0.42);
    expect(round.hands.every((hand) => hand.length === 7)).toBe(true);
    expect(round.discard).toHaveLength(1);
    expect(round.stock.length + round.discard.length + round.hands.flat().length).toBe(52);
    expect(round.openingPlay).toBe(true);
  });
});

describe("opening play before the first draw", () => {
  const rules = defaultGrandparentsRules();

  function openingState(): GameState {
    return {
      rules,
      scores: [0, 0, 0],
      log: [],
      round: {
        hands: [
          ["AH", "AD", "AS", "2C", "5D", "7S", "9C"],
          ["2D", "3D", "4D", "8C", "8H", "9H", "10S"],
          ["5S", "6S", "7H", "JC", "JD", "KC", "KS"],
        ],
        stock: ["KD"],
        discard: [],
        melds: { 0: [], 1: [], 2: [] },
        meldMetas: { 0: [], 1: [], 2: [] },
        currentPlayer: 0,
        phase: "draw",
        openingPlay: true,
      },
    };
  }

  it("lets the opening player lay a dealt meld before drawing", () => {
    const next = reduceGame(openingState(), { type: "LAY_MELDS", groups: [["AH", "AD", "AS"]] });
    expect(next.round.phase).toBe("draw");
    expect(next.round.openingPlay).toBe(true);
    expect(next.round.hands[0]).toEqual(["2C", "5D", "7S", "9C"]);
    expect(next.round.melds[0]).toEqual([["AH", "AD", "AS"]]);
  });

  it("still requires a draw before discarding on the opening turn", () => {
    const laid = reduceGame(openingState(), { type: "LAY_MELDS", groups: [["AH", "AD", "AS"]] });
    const discarded = reduceGame(laid, { type: "DISCARD", cardKey: "2C" });
    expect(discarded.round.phase).toBe("draw");
    expect(discarded.round.hands[0]).toEqual(["2C", "5D", "7S", "9C"]);
    expect(discarded.log.at(-1)).toContain("must draw stock or take discard");
  });

  it("closes opening play after the first draw", () => {
    const laid = reduceGame(openingState(), { type: "LAY_MELDS", groups: [["AH", "AD", "AS"]] });
    const drawn = reduceGame(laid, { type: "DRAW_STOCK" });
    expect(drawn.round.phase).toBe("play");
    expect(drawn.round.openingPlay).toBe(false);
    expect(drawn.round.hands[0]).toContain("KD");
  });

  it("does not allow a later player to meld before drawing", () => {
    const game = openingState();
    game.round.openingPlay = false;
    game.round.currentPlayer = 1;
    const next = reduceGame(game, { type: "LAY_MELDS", groups: [["2D", "3D", "4D"]] });
    expect(next.round.melds[1]).toEqual([]);
    expect(next.log.at(-1)).toContain("must draw stock or take discard");
  });
});

describe("meld validation", () => {
  const rules = defaultGrandparentsRules();

  it("accepts low Ace run", () => {
    const keys = ["AC", "2C", "3C"];
    expect(validateRun(keys, rules)?.kind).toBe("run");
  });

  it("accepts high Ace run", () => {
    const keys = ["QC", "KC", "AC"];
    expect(validateRun(keys, rules)?.kind).toBe("run");
  });

  it("rejects K-A-2 wrap", () => {
    const keys = ["KC", "AC", "2C"];
    expect(validateRun(keys, rules)).toBeNull();
  });

  it("requires distinct suits for sets", () => {
    const keys = ["AH", "AD", "AS"];
    expect(validateSet(keys, rules)?.kind).toBe("set");
  });

  it("orderMeldKeysForDisplay sorts runs ascending with low Ace", () => {
    const keys = ["3C", "AC", "2C"];
    expect(orderMeldKeysForDisplay(keys, rules)).toEqual(["AC", "2C", "3C"]);
  });

  it("orderMeldKeysForDisplay sorts runs ascending with high Ace", () => {
    const keys = ["AC", "QC", "KC"];
    expect(orderMeldKeysForDisplay(keys, rules)).toEqual(["QC", "KC", "AC"]);
  });

  it("orderMeldKeysForDisplay puts a low Ace under the 2 even when the owned fragment has a gap", () => {
    const keys = ["2C", "4C", "AC", "3C", "6C", "7C"];
    expect(orderMeldKeysForDisplay(keys, rules)).toEqual(["AC", "2C", "3C", "4C", "6C", "7C"]);
  });

  it("orderMeldKeysForDisplay sorts sets by suit", () => {
    const keys = ["AS", "AC", "AH"];
    expect(orderMeldKeysForDisplay(keys, rules)).toEqual(["AC", "AH", "AS"]);
  });
});

describe("scoring", () => {
  const rules = defaultGrandparentsRules();

  it("computes meld minus deadwood", () => {
    const melds = [["QC", "KC", "AC"]];
    const meldMetas = [validateRun(melds[0], rules)!];
    const pts = scoreRoundForSeat({
      melds,
      meldMetas,
      handRemainingKeys: ["2H"],
      rules,
    });
    expect(pts).toBe(10 + 10 + 15 - 5);
  });
});

describe("discard deep pickup contract", () => {
  it("rejects taking the top discard when that card cannot be played", () => {
    const rules = defaultGrandparentsRules();
    const game: GameState = {
      rules,
      round: {
        hands: [
          ["2C", "5D", "7S", "9C"],
          ["2D", "3D", "4D"],
          ["5S", "6S", "7H"],
        ],
        stock: ["KD"],
        discard: ["AH"],
        melds: { 0: [], 1: [], 2: [] },
        meldMetas: { 0: [], 1: [], 2: [] },
        currentPlayer: 0,
        phase: "draw",
      },
      scores: [0, 0, 0],
      log: [],
    };
    const g = reduceGame(game, { type: "TAKE_DISCARD", depth: 1 });
    expect(g.round.phase).toBe("draw");
    expect(g.round.hands[0]).toEqual(["2C", "5D", "7S", "9C"]);
    expect(g.round.discard).toEqual(["AH"]);
    expect(g.log.at(-1)).toContain("must be able to play the top discard");
  });

  it("allows taking the top discard when that card can be played", () => {
    const rules = defaultGrandparentsRules();
    const game: GameState = {
      rules,
      round: {
        hands: [
          ["AD", "AS", "7S", "9C"],
          ["2D", "3D", "4D"],
          ["5S", "6S", "7H"],
        ],
        stock: ["KD"],
        discard: ["AH"],
        melds: { 0: [], 1: [], 2: [] },
        meldMetas: { 0: [], 1: [], 2: [] },
        currentPlayer: 0,
        phase: "draw",
      },
      scores: [0, 0, 0],
      log: [],
    };
    const g = reduceGame(game, { type: "TAKE_DISCARD", depth: 1 });
    expect(g.round.phase).toBe("play");
    expect(g.round.hands[0]).toEqual(["AD", "AS", "7S", "9C", "AH"]);
    expect(g.round.discard).toEqual([]);
    expect(g.round.discardContractKey).toBeUndefined();
  });

  it("rejects a deep discard pickup when the deepest card cannot be melded", () => {
    const rules = defaultGrandparentsRules();
    const game: GameState = {
      rules,
      round: {
        hands: [
          ["2C", "5D", "7S", "9C"],
          ["2D", "3D", "4D"],
          ["5S", "6S", "7H"],
        ],
        stock: ["KD"],
        discard: ["AH", "8C", "9D"],
        melds: { 0: [], 1: [], 2: [] },
        meldMetas: { 0: [], 1: [], 2: [] },
        currentPlayer: 0,
        phase: "draw",
      },
      scores: [0, 0, 0],
      log: [],
    };
    const g = reduceGame(game, { type: "TAKE_DISCARD", depth: 3 });
    expect(g.round.phase).toBe("draw");
    expect(g.round.hands[0]).toEqual(game.round.hands[0]);
    expect(g.round.discard).toEqual(["AH", "8C", "9D"]);
    expect(g.log.at(-1)).toContain("must be able to meld deepest discard pickup");
  });

  it("puts the pickup and table plays back if the deepest taken card is not played", () => {
    const rules = defaultGrandparentsRules();
    const game: GameState = {
      rules,
      round: {
        hands: [
          ["AH", "AD", "AS"],
          ["2C", "3C", "4C"],
          ["5S", "6S", "7S"],
        ],
        stock: ["KD"],
        discard: ["8H", "9H", "10H"],
        melds: { 0: [], 1: [], 2: [] },
        meldMetas: { 0: [], 1: [], 2: [] },
        currentPlayer: 0,
        phase: "draw",
      },
      scores: [0, 0, 0],
      log: [],
    };
    let g = reduceGame(game, { type: "TAKE_DISCARD", depth: 3 });
    expect(g.round.discardContractKey).toBe("8H");
    expect(g.round.hands[0]).toEqual(["AH", "AD", "AS", "8H", "9H", "10H"]);
    g = reduceGame(g, { type: "LAY_MELDS", groups: [["AH", "AD", "AS"]] });
    expect(g.round.melds[0]).toEqual([["AH", "AD", "AS"]]);
    g = reduceGame(g, { type: "DISCARD", cardKey: "10H" });
    expect(g.round.phase).toBe("draw");
    expect(g.round.hands[0]).toEqual(["AH", "AD", "AS"]);
    expect(g.round.discard).toEqual(["8H", "9H", "10H"]);
    expect(g.round.melds[0]).toEqual([]);
    expect(g.round.discardContractKey).toBeUndefined();
    expect(g.log.at(-1)).toContain("put back");

    let g2 = reduceGame(game, { type: "TAKE_DISCARD", depth: 3 });
    g2 = reduceGame(g2, { type: "LAY_MELDS", groups: [["8H", "9H", "10H"]] });
    expect(g2.round.discardContractKey).toBeUndefined();
    g2 = reduceGame(g2, { type: "DISCARD", cardKey: "AH" });
    expect(g2.round.phase).toBe("draw");
  });

  it("ignores depth > 1 when deep contract rule is off", () => {
    const base = defaultGrandparentsRules();
    const rules = mergeRules(base, {
      turn: { ...base.turn, discardDeepPickupContract: false },
    });
    const game: GameState = {
      rules,
      round: {
        hands: [
          ["AH", "AD", "AS"],
          ["2C", "3C", "4C"],
          ["5S", "6S", "7S"],
        ],
        stock: ["KD"],
        discard: ["8H", "9H", "AC"],
        melds: { 0: [], 1: [], 2: [] },
        meldMetas: { 0: [], 1: [], 2: [] },
        currentPlayer: 0,
        phase: "draw",
      },
      scores: [0, 0, 0],
      log: [],
    };
    const g = reduceGame(game, { type: "TAKE_DISCARD", depth: 3 });
    expect(g.round.hands[0]).toEqual(["AH", "AD", "AS", "AC"]);
    expect(g.round.discard).toEqual(["8H", "9H"]);
    expect(g.round.discardContractKey).toBeUndefined();
  });
});

describe("lay off", () => {
  const rules = defaultGrandparentsRules();

  function playState(partial: Partial<GameState["round"]> & Pick<GameState["round"], "hands">): GameState {
    return {
      rules,
      scores: [0, 0, 0],
      log: [],
      round: {
        stock: ["KD"],
        discard: [],
        melds: { 0: [], 1: [], 2: [] },
        meldMetas: { 0: [], 1: [], 2: [] },
        currentPlayer: 0,
        phase: "play",
        ...partial,
      },
    };
  }

  it("lets a player lay 2H and 3H together onto an opponent 4-5-6H run", () => {
    const game = playState({
      hands: [["2H", "3H", "9C"], ["3D"], ["4S"]],
      melds: { 0: [], 1: [["4H", "5H", "6H"]], 2: [] },
      meldMetas: { 0: [], 1: [validateRun(["4H", "5H", "6H"], rules)!], 2: [] },
    });
    const next = reduceGame(game, { type: "LAY_OFF", cardKeys: ["2H", "3H"] });
    expect(next.round.hands[0]).toEqual(["9C"]);
    expect(next.round.melds[1]?.[0]).toEqual(["4H", "5H", "6H", "2H", "3H"]);
    expect(next.log.at(-1)).toContain("laid off");
  });

  it("lets a player lay a single 2H onto an opponent 3-4-5H run", () => {
    const game = playState({
      hands: [["2H", "9C"], ["3D"], ["4S"]],
      melds: { 0: [], 1: [["3H", "4H", "5H"]], 2: [] },
      meldMetas: { 0: [], 1: [validateRun(["3H", "4H", "5H"], rules)!], 2: [] },
    });
    const next = reduceGame(game, { type: "LAY_OFF", cardKeys: ["2H"] });
    expect(next.round.hands[0]).toEqual(["9C"]);
    expect(next.round.melds[1]?.[0]).toEqual(["3H", "4H", "5H", "2H"]);
    expect(next.log.at(-1)).toContain("laid off");
  });

  it("lets a player lay an Ace onto their own three-Ace set", () => {
    const game = playState({
      hands: [["AH", "9C"], ["3D"], ["4S"]],
      melds: { 0: [["AS", "AD", "AC"]], 1: [], 2: [] },
      meldMetas: { 0: [validateSet(["AS", "AD", "AC"], rules)!], 1: [], 2: [] },
    });
    const next = reduceGame(game, { type: "LAY_OFF", cardKeys: ["AH"] });
    expect(next.round.hands[0]).toEqual(["9C"]);
    expect(next.round.melds[0]?.[0]).toEqual(["AS", "AD", "AC", "AH"]);
  });

  it("prefers laying a card onto a run when a set would also fit", () => {
    const target = findLayOffTarget(
      {
        0: [],
        1: [
          ["9C", "9D", "9S"],
          ["6H", "7H", "8H"],
        ],
        2: [],
      },
      ["9H"],
      rules,
    );
    expect(target?.meldIndex).toBe(1);
    expect(target?.meta.kind).toBe("run");
  });
});

describe("engine smoke", () => {
  it("plays draw then discard", () => {
    const rng = mulberry32(7);
    let game = createInitialGame(defaultGrandparentsRules(), rng);
    const seat = game.round.currentPlayer;
    expect(game.round.phase).toBe("draw");
    game = reduceGame(game, { type: "DRAW_STOCK" });
    expect(game.round.phase).toBe("play");
    const discardPick = game.round.hands[seat][game.round.hands[seat].length - 1];
    game = reduceGame(game, { type: "DISCARD", cardKey: discardPick });
    expect(game.round.phase).toBe("draw");
    expect(game.round.currentPlayer).toBe((seat + 1) % 3);
  });

  it("scores the hand and keeps the table up when a player goes out", () => {
    const rules = defaultGrandparentsRules();
    const queens = ["QC", "QD", "QS"];
    const game: GameState = {
      rules,
      scores: [0, 0, 0],
      log: [],
      round: {
        hands: [["2C"], ["9D", "8S"], ["4H", "5H"]],
        stock: ["KD"],
        discard: ["3C"],
        melds: { 0: [queens], 1: [], 2: [] },
        meldMetas: { 0: [validateMeldGroup(queens, rules)!], 1: [], 2: [] },
        currentPlayer: 0,
        phase: "play",
      },
    };
    const next = reduceGame(game, { type: "DISCARD", cardKey: "2C" });
    expect(next.roundComplete).toBe(true);
    expect(next.round.hands[0]).toEqual([]);
    expect(next.round.melds[0]?.[0]).toEqual(["QC", "QD", "QS"]);
    expect(next.scores[0]).toBe(30);
  });
});

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
