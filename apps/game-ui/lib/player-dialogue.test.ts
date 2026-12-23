import { describe, expect, it } from "vitest";
import {
  DialogueAction,
  DialogueAudience,
  DialogueSpeaker,
  PLAYER_DIALOGUE,
  dialogueLines,
  exchangesFor,
  pickDialogue,
  pickExchange,
  titleIdleSequence,
} from "@rummy/shared-types";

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

  it("keeps call-and-response pairs together", () => {
    expect(exchangesFor(DialogueAction.Opening)[0]?.turns.map((turn) => turn.text)).toEqual([
      "Your move, kiddo.",
      "Go on, show us what you've got.",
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
  });
});
