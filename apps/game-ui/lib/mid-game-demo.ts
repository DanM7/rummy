import {
  createStandardDeck,
  serializeCard,
  shuffleCopy,
} from "@rummy/card-engine";
import {
  defaultGrandparentsRules,
  emptyMeldsRecord,
  emptyMetaRecord,
  emptyOwnersRecord,
  validateMeldGroup,
  type GameState,
  type RulesConfig,
} from "@rummy/rummy-rules";
import {
  DialogueAction,
  DialogueAudience,
  DialogueSpeaker,
  exchangeLineFor,
  pickDialogue,
  pickExchange,
  type AiPersonaDefinition,
} from "@rummy/shared-types";

/**
 * Wireframe mid-game snapshot (Gemini kitchen layout).
 * Seat 0 = Me, seat 1 = Shirley (left), seat 2 = Jim (right).
 * A few wireframe duplicates were adjusted so the deck stays legal.
 */
export function midGameDialogue(): Record<number, string> {
  const taunt = pickExchange(DialogueAction.Taunt);
  return {
    1:
      exchangeLineFor(taunt, DialogueSpeaker.Shirley) ??
      pickDialogue(DialogueSpeaker.Shirley, DialogueAction.Taunt, DialogueAudience.ToMe),
    2:
      exchangeLineFor(taunt, DialogueSpeaker.Jim) ??
      pickDialogue(DialogueSpeaker.Jim, DialogueAction.Taunt, DialogueAudience.ToMe),
  };
}

export const MID_GAME_DIALOGUE: Record<number, string> = midGameDialogue();

export const MID_GAME_PERSONAS: AiPersonaDefinition[] = [
  {
    id: "grandma-shirley",
    displayName: "Shirley",
    portraitEmoji: "🧶",
    personalityPrompt:
      "Warm, nurturing banter — slips in playful reminders about posture and hydration.",
    playStylePrompt:
      "Ultra-conservative draws; hoards aces and avoids chasing risky discards. Called Lady Octopus because she never lets an Ace go unless every other card is still a live meld. Never discard a third face card or Ace when two of that rank already sit in the discard pile.",
  },
  {
    id: "poppa-jim",
    displayName: "Jim",
    portraitEmoji: "🎩",
    personalityPrompt:
      "Dry wit, pretend-grumpy, affectionate underneath — thinks he's funnier than he is.",
    playStylePrompt:
      "Aggressive when chasing runs; remembers discards and teases opponents verbally. Never discard an Ace on top of another Ace, and never discard a third face card or Ace when two of that rank already sit in the discard pile — that hands someone 30–45 points.",
  },
];

const HUMAN_HAND = ["2H", "5S", "6S", "7S", "9H", "KD", "AC"] as const;
const SHIRLEY_HAND = ["2D", "4D", "9C"] as const;
const JIM_HAND = ["2S", "4S", "10H"] as const;

const MELDS: Record<number, string[][]> = {
  0: [
    ["4H", "5H", "6H", "7H"],
    ["JS", "QS", "KS"],
    ["8C", "8D", "8H"],
  ],
  1: [
    ["3H", "3D", "3C"],
    ["5C", "6C", "7C"],
  ],
  2: [
    ["10C", "JC", "QC", "KC"],
    ["AD", "AS", "AH"],
  ],
};

const DISCARD = ["7D", "5D", "9D"] as const;

function usedKeys(): Set<string> {
  const keys = new Set<string>();
  for (const k of HUMAN_HAND) keys.add(k);
  for (const k of SHIRLEY_HAND) keys.add(k);
  for (const k of JIM_HAND) keys.add(k);
  for (const k of DISCARD) keys.add(k);
  for (const groups of Object.values(MELDS)) {
    for (const group of groups) {
      for (const k of group) keys.add(k);
    }
  }
  return keys;
}

export function createMidGameDemo(
  rules: RulesConfig = defaultGrandparentsRules(),
  rng: () => number = Math.random,
): GameState {
  const seatCount = 3;
  const claimed = usedKeys();
  const remainder = shuffleCopy(
    createStandardDeck().filter((c) => !claimed.has(serializeCard(c))),
    rng,
  ).map(serializeCard);

  const melds = emptyMeldsRecord(seatCount);
  const meldMetas = emptyMetaRecord(seatCount);
  const meldOwners = emptyOwnersRecord(seatCount);
  for (let seat = 0; seat < seatCount; seat++) {
    const groups = MELDS[seat] ?? [];
    melds[seat] = groups.map((g) => [...g]);
    meldMetas[seat] = groups.map((group) => {
      const meta = validateMeldGroup(group, rules);
      if (!meta) {
        throw new Error(`Mid-game demo has invalid meld: ${group.join(",")}`);
      }
      return meta;
    });
    meldOwners[seat] = groups.map((group) => group.map(() => seat));
  }

  return {
    rules: {
      ...rules,
      players: { ...rules.players, seatCount },
    },
    scores: [35, 42, 58],
    log: ["Loaded kitchen wireframe mid-game demo."],
    round: {
      hands: [[...HUMAN_HAND], [...SHIRLEY_HAND], [...JIM_HAND]],
      stock: remainder,
      discard: [...DISCARD],
      melds,
      meldMetas,
      meldOwners,
      currentPlayer: 0,
      phase: "draw",
      openingPlay: false,
    },
  };
}
