import { describe, expect, it } from "vitest";
import {
  createInitialGame,
  defaultGrandparentsRules,
  reduceGame,
} from "@rummy/rummy-rules";
import {
  jimReactionForPlay,
  newlyLaidMeldPoints,
  newlyPlayedCardPoints,
  pauseForBetweenRounds,
  pauseForSpeed,
  playLaidAceSet,
} from "./table-talk";

function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("newlyLaidMeldPoints", () => {
  it("counts face-card sets at 30 points", () => {
    const rules = defaultGrandparentsRules();
    let game = createInitialGame(rules, seededRng(1));
    const seat = 1;
    game = {
      ...game,
      round: {
        ...game.round,
        currentPlayer: seat,
        phase: "play",
        hands: game.round.hands.map((hand, i) =>
          i === seat ? ["QH", "QD", "QS", "2C"] : hand,
        ),
      },
    };
    const after = reduceGame(game, { type: "LAY_MELDS", groups: [["QH", "QD", "QS"]] });
    expect(newlyLaidMeldPoints(game, after, seat)).toBe(30);
  });

  it("counts a short numeric set below the groan threshold", () => {
    const rules = defaultGrandparentsRules();
    let game = createInitialGame(rules, seededRng(1));
    const seat = 1;
    game = {
      ...game,
      round: {
        ...game.round,
        currentPlayer: seat,
        phase: "play",
        hands: game.round.hands.map((hand, i) =>
          i === seat ? ["5H", "5D", "5S", "2C"] : hand,
        ),
      },
    };
    const after = reduceGame(game, { type: "LAY_MELDS", groups: [["5H", "5D", "5S"]] });
    expect(newlyLaidMeldPoints(game, after, seat)).toBe(15);
  });
});

describe("jimReactionForPlay", () => {
  it("uses the ace line when the player lays three or four aces", () => {
    const rules = defaultGrandparentsRules();
    let game = createInitialGame(rules, seededRng(1));
    game = {
      ...game,
      round: {
        ...game.round,
        currentPlayer: 0,
        phase: "play",
        hands: game.round.hands.map((hand, i) =>
          i === 0 ? ["AH", "AD", "AS", "2C"] : hand,
        ),
      },
    };
    const after = reduceGame(game, { type: "LAY_MELDS", groups: [["AH", "AD", "AS"]] });
    expect(playLaidAceSet(game, after, 0)).toBe(true);
    expect(jimReactionForPlay(game, after, 0)).toBe("Ohhhh Danny, what a play.");
  });

  it("uses the nice-cards line for a lay worth 30 or more", () => {
    const rules = defaultGrandparentsRules();
    let game = createInitialGame(rules, seededRng(1));
    game = {
      ...game,
      round: {
        ...game.round,
        currentPlayer: 0,
        phase: "play",
        hands: game.round.hands.map((hand, i) =>
          i === 0 ? ["QH", "QD", "QS", "2C"] : hand,
        ),
      },
    };
    const after = reduceGame(game, { type: "LAY_MELDS", groups: [["QH", "QD", "QS"]] });
    expect(newlyPlayedCardPoints(game, after, 0)).toBe(30);
    expect(jimReactionForPlay(game, after, 0)).toBe("Those are some nice cards");
  });

  it("uses the small-play line under 30 points", () => {
    const rules = defaultGrandparentsRules();
    let game = createInitialGame(rules, seededRng(1));
    game = {
      ...game,
      round: {
        ...game.round,
        currentPlayer: 0,
        phase: "play",
        hands: game.round.hands.map((hand, i) =>
          i === 0 ? ["5H", "5D", "5S", "2C"] : hand,
        ),
      },
    };
    const after = reduceGame(game, { type: "LAY_MELDS", groups: [["5H", "5D", "5S"]] });
    expect(newlyPlayedCardPoints(game, after, 0)).toBe(15);
    expect(jimReactionForPlay(game, after, 0)).toBe("There ya go, Danny.");
  });
});

describe("pauseForBetweenRounds", () => {
  it("still waits at 3x so between-round talk cannot freeze the table", async () => {
    const started = Date.now();
    await pauseForSpeed(3, 1400, 2200);
    expect(Date.now() - started).toBeLessThan(50);
    const talkStarted = Date.now();
    await pauseForBetweenRounds(2, 1400, 2200);
    expect(Date.now() - talkStarted).toBeGreaterThanOrEqual(1100);
    const fastTalkStarted = Date.now();
    await pauseForBetweenRounds(3, 1400, 2200);
    expect(Date.now() - fastTalkStarted).toBeGreaterThanOrEqual(900);
  });
});
