import { describe, expect, it, vi } from "vitest";
import { defaultGrandparentsRules } from "@rummy/rummy-rules";
import { parseAiDecision } from "./decision-parser.js";
import { chooseDiscardPickup, chooseSafeDiscard, heuristicDecision } from "./heuristic.js";
import { generateDecisionWithOpenAI } from "./openai-runner.js";

const shirley = {
  id: "grandma-shirley",
  displayName: "Shirley",
  portraitEmoji: "🧶",
  personalityPrompt: "test",
  playStylePrompt: "conservative",
};
const jim = {
  id: "poppa-jim",
  displayName: "Jim",
  portraitEmoji: "🎩",
  personalityPrompt: "test",
  playStylePrompt: "aggressive",
};

describe("parseAiDecision", () => {
  it("parses draw payloads", () => {
    expect(
      parseAiDecision({
        phaseContext: "draw",
        drawChoice: "take_discard",
        dialogue: "Hmm.",
      }),
    ).toMatchObject({ phaseContext: "draw", drawChoice: "take_discard" });
  });

  it("parses draw payloads with discardTakeDepth", () => {
    expect(
      parseAiDecision({
        phaseContext: "draw",
        drawChoice: "take_discard",
        discardTakeDepth: 3,
      }),
    ).toMatchObject({
      phaseContext: "draw",
      drawChoice: "take_discard",
      discardTakeDepth: 3,
    });
  });

  it("parses play payloads", () => {
    expect(
      parseAiDecision({
        phaseContext: "play",
        melds: [["AH", "AD", "AS"]],
        discardCardKey: "2C",
      }),
    ).toMatchObject({ discardCardKey: "2C" });
  });

  it("rejects malformed payloads", () => {
    expect(parseAiDecision({ phaseContext: "play" })).toBeNull();
  });
});

describe("heuristicDecision", () => {
  const persona = {
    id: "jim",
    displayName: "Jim",
    portraitEmoji: "🃏",
    personalityPrompt: "test",
    playStylePrompt: "aggressive",
  };
  const rules = defaultGrandparentsRules();

  it("lays every queen and does not discard the leftover queen", () => {
    const decision = heuristicDecision({
      persona,
      rules,
      snapshot: {
        stockRemaining: 20,
        discardTop: "2C",
        discardPileDepth: 1,
        meldsByPlayer: {},
        yourHandKeys: ["QC", "QD", "QS", "QH", "2D", "9S", "4H", "7C"],
        currentPlayerSeat: 2,
        seatCount: 3,
      },
      history: [],
      phaseContext: "play",
    });
    expect(decision.phaseContext).toBe("play");
    if (decision.phaseContext !== "play") return;
    expect(decision.melds.flat().sort()).toEqual(["QC", "QD", "QH", "QS"]);
    expect(decision.discardCardKey).not.toMatch(/^Q/);
  });

  it("lays off an Ace onto a table set and does not discard it", () => {
    const decision = heuristicDecision({
      persona,
      rules,
      snapshot: {
        stockRemaining: 20,
        discardTop: "2C",
        discardPileDepth: 1,
        meldsByPlayer: { 0: [["AS", "AD", "AC"]], 1: [], 2: [] },
        yourHandKeys: ["AH", "2D", "9S", "4H"],
        currentPlayerSeat: 2,
        seatCount: 3,
      },
      history: [],
      phaseContext: "play",
    });
    expect(decision.phaseContext).toBe("play");
    if (decision.phaseContext !== "play") return;
    expect(decision.layOffs?.flat()).toEqual(["AH"]);
    expect(decision.discardCardKey).not.toBe("AH");
  });

  it("keeps Shirley from discarding an Ace while cheaper cards remain", () => {
    const decision = heuristicDecision({
      persona: shirley,
      rules,
      snapshot: {
        stockRemaining: 20,
        discardTop: "2C",
        discardPileDepth: 1,
        discardKeys: ["2C"],
        meldsByPlayer: {},
        yourHandKeys: ["AH", "2D", "9S", "4H"],
        currentPlayerSeat: 1,
        seatCount: 3,
      },
      history: [],
      phaseContext: "play",
    });
    expect(decision.phaseContext).toBe("play");
    if (decision.phaseContext !== "play") return;
    expect(decision.discardCardKey).not.toBe("AH");
  });

  it("keeps Jim from stacking an Ace on a discarded Ace", () => {
    const decision = heuristicDecision({
      persona: jim,
      rules,
      snapshot: {
        stockRemaining: 20,
        discardTop: "AH",
        discardPileDepth: 2,
        discardKeys: ["3C", "AH"],
        meldsByPlayer: {},
        yourHandKeys: ["AD", "2D", "9S", "4H"],
        currentPlayerSeat: 2,
        seatCount: 3,
      },
      history: [],
      phaseContext: "play",
    });
    expect(decision.phaseContext).toBe("play");
    if (decision.phaseContext !== "play") return;
    expect(decision.discardCardKey).not.toBe("AD");
  });

  it("does not discard a third Queen when two Queens are already in the pile", () => {
    const decision = heuristicDecision({
      persona: jim,
      rules,
      snapshot: {
        stockRemaining: 20,
        discardTop: "QH",
        discardPileDepth: 3,
        discardKeys: ["2C", "QS", "QH"],
        meldsByPlayer: {},
        yourHandKeys: ["QD", "3D", "8S", "4H"],
        currentPlayerSeat: 2,
        seatCount: 3,
      },
      history: [],
      phaseContext: "play",
    });
    expect(decision.phaseContext).toBe("play");
    if (decision.phaseContext !== "play") return;
    expect(decision.discardCardKey).not.toBe("QD");
  });

  it("does not discard an 8 on top of another 8", () => {
    const discard = chooseSafeDiscard({
      hand: ["8S", "2D", "9C", "4H"],
      melds: {},
      rules,
      discardPile: ["3C", "8H"],
      persona: jim,
    });
    expect(discard).not.toBe("8S");
  });

  it("takes the discard when the top card completes a meld", () => {
    const decision = heuristicDecision({
      persona: jim,
      rules,
      snapshot: {
        stockRemaining: 20,
        discardTop: "8S",
        discardPileDepth: 1,
        discardKeys: ["8S"],
        meldsByPlayer: {},
        yourHandKeys: ["8C", "8D", "2H", "9S"],
        currentPlayerSeat: 2,
        seatCount: 3,
      },
      history: [],
      phaseContext: "draw",
    });
    expect(decision.phaseContext).toBe("draw");
    if (decision.phaseContext !== "draw") return;
    expect(decision.drawChoice).toBe("take_discard");
  });

  it("lets Jim scoop a deep pile for a meld and keeps Shirley from doing the same", () => {
    const discardPile = ["8S", "2C", "3D", "4H", "5S", "6C", "7D", "9H", "2H"];
    const hand = ["8D", "8H", "2S", "9C", "KD", "4S", "JH"];
    const jimPick = chooseDiscardPickup({
      hand,
      discardPile,
      melds: {},
      rules,
      persona: jim,
      seat: 2,
    });
    const shirleyPick = chooseDiscardPickup({
      hand,
      discardPile,
      melds: {},
      rules,
      persona: shirley,
      seat: 1,
    });
    expect(jimPick.take).toBe(true);
    expect(jimPick.depth).toBe(9);
    expect(shirleyPick.take).toBe(false);
  });
});

describe("generateDecisionWithOpenAI mock", () => {
  it("parses assistant JSON", async () => {
    const fakeClient = {
      chat: {
        completions: {
          create: vi.fn(async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    phaseContext: "draw",
                    drawChoice: "draw_stock",
                  }),
                },
              },
            ],
          })),
        },
      },
    };

    const decision = await generateDecisionWithOpenAI({
      client: fakeClient as never,
      model: "gpt-test",
      persona: {
        id: "test",
        displayName: "Tester",
        portraitEmoji: "🃏",
        personalityPrompt: "test",
        playStylePrompt: "test",
      },
      rules: {} as never,
      snapshot: {
        stockRemaining: 10,
        discardTop: null,
        discardPileDepth: 0,
        meldsByPlayer: {},
        yourHandKeys: [],
        currentPlayerSeat: 1,
        seatCount: 3,
      },
      history: [],
      phaseContext: "draw",
    });

    expect(decision?.phaseContext).toBe("draw");
  });
});
