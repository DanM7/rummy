import type { AiPersonaDefinition } from "./ai.js";
import playerDialogue from "./player-dialogue.json" with { type: "json" };

/** Table speakers whose lines live in `player-dialogue.json`. */
export enum DialogueSpeaker {
  Shirley = "shirley",
  Jim = "jim",
}

/**
 * Game moments that can trigger a spoken line.
 * Add new lines under the matching action in `player-dialogue.json`.
 */
export enum DialogueAction {
  Draw = "Draw",
  DrawDiscard = "DrawDiscard",
  Play = "Play",
  Discard = "Discard",
  Win = "Win",
  Lose = "Lose",
  Taunt = "Taunt",
  OneCard = "OneCard",
  Groan = "Groan",
  YourTurn = "YourTurn",
  Opening = "Opening",
  Idle = "Idle",
  React = "React",
}

/**
 * Who a line is aimed at.
 * `toMe` is the human player (Shirley sometimes calls them Jay).
 */
export enum DialogueAudience {
  ToMe = "toMe",
  ToShirley = "toShirley",
  ToJim = "toJim",
  ToAll = "toAll",
}

export type DialogueAudienceBuckets = Partial<Record<DialogueAudience, string[]>>;

export type SpeakerDialogue = Record<DialogueAction, DialogueAudienceBuckets>;

/** One spoken beat inside a paired exchange. */
export type DialogueTurn = {
  speaker: DialogueSpeaker;
  audience: DialogueAudience;
  text: string;
};

/**
 * Call-and-response lines that must stay together.
 * Add new pairs under the matching action in `player-dialogue.json`.
 */
export type DialogueExchange = {
  id: string;
  turns: DialogueTurn[];
};

export type TitleIdleLine = DialogueTurn;

export type PlayerDialogueCatalog = {
  actions: DialogueAction[];
  audiences: DialogueAudience[];
  shirley: SpeakerDialogue;
  jim: SpeakerDialogue;
  exchanges: Partial<Record<DialogueAction, DialogueExchange[]>>;
  titleIdleDefaults: Record<DialogueSpeaker, string>;
};

export const PLAYER_DIALOGUE = playerDialogue as PlayerDialogueCatalog;

const FALLBACK_LINE: Record<DialogueSpeaker, string> = {
  [DialogueSpeaker.Shirley]: "Alright then.",
  [DialogueSpeaker.Jim]: "Go on, show us what you've got.",
};

export function speakerFromPersona(
  persona: Pick<AiPersonaDefinition, "id" | "displayName"> | undefined,
): DialogueSpeaker {
  const haystack = `${persona?.id ?? ""} ${persona?.displayName ?? ""}`;
  return /shirley/i.test(haystack) ? DialogueSpeaker.Shirley : DialogueSpeaker.Jim;
}

export function speakerFromSeat(seat: number): DialogueSpeaker {
  return seat === 1 ? DialogueSpeaker.Shirley : DialogueSpeaker.Jim;
}

function bucketsFor(speaker: DialogueSpeaker, action: DialogueAction): DialogueAudienceBuckets {
  return PLAYER_DIALOGUE[speaker][action] ?? {};
}

export function exchangesFor(action: DialogueAction): DialogueExchange[] {
  return PLAYER_DIALOGUE.exchanges[action] ?? [];
}

function exchangeLines(
  speaker: DialogueSpeaker,
  action: DialogueAction,
  audience?: DialogueAudience,
): string[] {
  return exchangesFor(action)
    .flatMap((exchange) => exchange.turns)
    .filter((turn) => turn.speaker === speaker && (!audience || turn.audience === audience))
    .map((turn) => turn.text);
}

/** Lines for one speaker + action, optionally narrowed to a single audience. */
export function dialogueLines(
  speaker: DialogueSpeaker,
  action: DialogueAction,
  audience?: DialogueAudience,
): string[] {
  const buckets = bucketsFor(speaker, action);
  const solo = audience
    ? [...(buckets[audience] ?? [])]
    : Object.values(buckets).flatMap((lines) => lines ?? []);
  return [...solo, ...exchangeLines(speaker, action, audience)];
}

/** Pick one paired exchange for an action, keeping every turn in order. */
export function pickExchange(action: DialogueAction): DialogueExchange | undefined {
  const exchanges = exchangesFor(action);
  if (exchanges.length === 0) return undefined;
  return exchanges[Math.floor(Math.random() * exchanges.length)];
}

export function exchangeLineFor(
  exchange: DialogueExchange | undefined,
  speaker: DialogueSpeaker,
): string | undefined {
  return exchange?.turns.find((turn) => turn.speaker === speaker)?.text;
}

function pickRandom(lines: string[], fallback: string): string {
  if (lines.length === 0) return fallback;
  return lines[Math.floor(Math.random() * lines.length)] ?? fallback;
}

/**
 * Pick a spoken line. Prefers the requested audience, then table-wide lines,
 * then any remaining line for that action.
 */
export function pickDialogue(
  speaker: DialogueSpeaker,
  action: DialogueAction,
  audience?: DialogueAudience,
): string {
  const fallback = FALLBACK_LINE[speaker];
  if (audience) {
    const targeted = dialogueLines(speaker, action, audience);
    if (targeted.length > 0) return pickRandom(targeted, fallback);
    const tableWide = dialogueLines(speaker, action, DialogueAudience.ToAll);
    if (tableWide.length > 0) return pickRandom(tableWide, fallback);
  }
  return pickRandom(dialogueLines(speaker, action), fallback);
}

export function pickPersonaDialogue(
  persona: Pick<AiPersonaDefinition, "id" | "displayName"> | undefined,
  action: DialogueAction,
  audience?: DialogueAudience,
): string {
  return pickDialogue(speakerFromPersona(persona), action, audience);
}

export function titleIdleSequence(): TitleIdleLine[] {
  return exchangesFor(DialogueAction.Idle).flatMap((exchange) => exchange.turns);
}

export function titleIdleDefaults(): Record<DialogueSpeaker, string> {
  return PLAYER_DIALOGUE.titleIdleDefaults;
}
