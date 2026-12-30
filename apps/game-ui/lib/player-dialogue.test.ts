import { describe, expect, it } from "vitest";
import {
  DialogueAction,
  DialogueAudience,
  DialogueSpeaker,
  PLAYER_DIALOGUE,
  bundledPlayerDialogue,
  dialogueLines,
  exchangesFor,
  pickDialogue,
  pickExchange,
  pickJimPlayReaction,
  setPlayerDialogueCatalog,
  titleBanterSequence,
  titleIdleSequence,
} from "@rummy/shared-types";
import { dialogueCatalogUrl, LIVE_DIALOGUE_URL } from "./dialogue-catalog";

describe("player dialogue catalog", () => {
  it("groups every action under Shirley and Jim", () => {
    for (const action of Object.values(DialogueAction)) {
      expect(PLAYER_DIALOGUE.shirley[action]).toBeDefined();
      expect(PLAYER_DIALOGUE.jim[action]).toBeDefined();
    }
  });

  it("keeps one-card announcements on the table-wide audience", () => {
    expect(dialogueLines(DialogueSpeaker.Shirley, DialogueAction.OneCard, DialogueAudience.ToAll)).toContain(
      "I'm down to one card, kiddo.",
    );
    expect(dialogueLines(DialogueSpeaker.Jim, DialogueAction.OneCard, DialogueAudience.ToAll)).toContain(
      "One card. Don't blink.",
    );
  });

  it("aims Shirley's turn prompt at the player and Jim's groan at Shirley", () => {
    expect(pickDialogue(DialogueSpeaker.Shirley, DialogueAction.YourTurn, DialogueAudience.ToMe)).toBe(
      "Your turn, Jay.",
    );
    expect(dialogueLines(DialogueSpeaker.Jim, DialogueAction.Groan, DialogueAudience.ToShirley)).toContain(
      "Ohhhhh, Shirley...",
    );
  });

  it("lets Jim react to the player's lays from the React category", () => {
    expect(pickJimPlayReaction("aces")).toBe("Ohhhh Danny, what a play.");
    expect(pickJimPlayReaction("niceCards")).toBe("Those are some nice cards");
    expect(pickJimPlayReaction("smallPlay")).toBe("There ya go, Danny.");
  });

  it("preserves the title-screen conversation order", () => {
    expect(titleIdleSequence().map((line) => line.speaker)).toEqual([
      "shirley",
      "jim",
      "shirley",
      "jim",
      "shirley",
      "jim",
      "shirley",
      "jim",
    ]);
  });

  it("plays every catalog line on the title screen without dropping Idle order", () => {
    const banter = titleBanterSequence();
    expect(banter.slice(0, 8).map((line) => line.text)).toEqual(titleIdleSequence().map((line) => line.text));
    expect(banter.some((line) => line.text === "Let's see what the deck has for me.")).toBe(true);
    expect(banter.some((line) => line.text === "Cards are out whenever you are.")).toBe(true);
    expect(new Set(banter.map((line) => `${line.speaker}:${line.text}`)).size).toBe(banter.length);
  });

  it("keeps call-and-response pairs together", () => {
    expect(exchangesFor(DialogueAction.Opening)[0]?.turns.map((turn) => turn.text)).toEqual([
      "Your move, kiddo.",
      "Go on, show us what you've got.",
    ]);
    expect(exchangesFor(DialogueAction.OpeningPlay).length).toBeGreaterThan(0);
    expect(exchangesFor(DialogueAction.OpeningPlay)[0]?.turns.map((turn) => turn.speaker)).toEqual([
      "shirley",
      "jim",
    ]);
    expect(exchangesFor(DialogueAction.YourTurn)[0]?.turns.map((turn) => turn.text)).toEqual([
      "Your turn, Jay.",
      "I know, I know.",
    ]);
    expect(exchangesFor(DialogueAction.Taunt)[0]?.turns.map((turn) => turn.speaker)).toEqual([
      "shirley",
      "jim",
    ]);
    expect(pickExchange(DialogueAction.Idle)?.turns).toHaveLength(2);
    expect(exchangesFor(DialogueAction.BetweenRounds)[0]?.turns.map((turn) => turn.text)).toEqual([
      "Did you brew another pot of coffee?",
      "Already on. This table runs on coffee and stubbornness.",
    ]);
  });

  it("reads local dialogue from the app and live dialogue from GitHub", () => {
    expect(dialogueCatalogUrl("localhost")).toBe("/api/dialogue");
    expect(dialogueCatalogUrl("rummy.example")).toBe(LIVE_DIALOGUE_URL);
  });

  it("uses a loaded catalog instead of the bundled fallback", () => {
    const loaded = structuredClone(bundledPlayerDialogue());
    loaded.shirley.YourTurn.toMe = ["Loaded line, Jay."];
    loaded.exchanges.YourTurn = [];
    setPlayerDialogueCatalog(loaded);
    expect(pickDialogue(DialogueSpeaker.Shirley, DialogueAction.YourTurn, DialogueAudience.ToMe)).toBe(
      "Loaded line, Jay.",
    );
    setPlayerDialogueCatalog(bundledPlayerDialogue());
  });
});
