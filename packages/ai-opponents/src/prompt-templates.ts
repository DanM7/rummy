import type { RulesConfig } from "@rummy/rummy-rules";
import type {
  AiPersonaDefinition,
  AiTurnHistoryEntry,
  VisibleGameSnapshot,
} from "@rummy/shared-types";

export function buildDecisionPrompt(params: {
  persona: AiPersonaDefinition;
  rules: RulesConfig;
  snapshot: VisibleGameSnapshot;
  history: AiTurnHistoryEntry[];
  phaseContext: "draw" | "play";
}): string {
  const { persona, rules, snapshot, history, phaseContext } = params;

  const personaBlock = [
    `Display name: ${persona.displayName}`,
    `Personality (dialogue tone): ${persona.personalityPrompt}`,
    `Play style (strategy bias): ${persona.playStylePrompt}`,
  ].join("\n");

  const rulesJson = JSON.stringify(rules, null, 2);

  const snapshotJson = JSON.stringify(snapshot, null, 2);

  const historyLines =
    history.length === 0
      ? "None yet."
      : history.map((h) => `- Seat ${h.seat}: ${h.summary}`).join("\n");

  const phaseInstructions =
    phaseContext === "draw"
      ? [
          "Return ONLY JSON with shape:",
          `{ "phaseContext": "draw", "drawChoice": "draw_stock" | "take_discard", "discardTakeDepth": number (optional, >=1), "dialogue": string (optional) }`,
          "Choose whether to draw facedown from stock or take cards from the discard pile.",
          "If taking discard: optional discardTakeDepth is how many cards to take from the top (default 1). Deepest card taken must be melded before discarding to end the turn when house rules say so (see rules.turn.discardDeepPickupContract).",
        ].join("\n")
      : [
          "Return ONLY JSON with shape:",
          `{ "phaseContext": "play", "melds": string[][], "layOffs": string[][] (optional), "discardCardKey": string, "dialogue": string (optional) }`,
          "melds uses card keys like AH or 10S (rank+suit letter). Empty array allowed.",
          "layOffs are cards that extend an existing table meld, including an opponent meld. Never discard a card that can still be melded or laid off.",
          "discardCardKey MUST exist in your current hand keys.",
          "TABLE SENSE (mandatory): Shirley / Lady Octopus never discards an Ace unless every other remaining card is still a live meld or lay-off.",
          "Never discard an Ace when an Ace is already in the discard pile — two Aces on the pile let the next player scoop them with a third Ace for 45.",
          "Never discard a third card of the same rank when two of that rank already sit in the discard pile, especially Aces and face cards (10/J/Q/K). That is giving away points.",
          "The full discard pile is snapshot.discardKeys (oldest first, last card is the top).",
        ].join("\n");

  return [
    "You are a tabletop playing-card reasoning assistant embedded in a configurable Rummy engine.",
    personaBlock,
    "HOUSE RULE CONFIG JSON:",
    rulesJson,
    "VISIBLE STATE JSON:",
    snapshotJson,
    "RECENT HISTORY:",
    historyLines,
    phaseInstructions,
    "Stay inside JSON — no prose outside the JSON object.",
  ].join("\n\n");
}
