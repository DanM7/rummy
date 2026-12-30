import type { AiPersonaDefinition } from "./ai.js";
import bundledDialogue from "./player-dialogue.json" with { type: "json" };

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
  OpeningPlay = "OpeningPlay",
  Idle = "Idle",
  BetweenRounds = "BetweenRounds",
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

export type DialogueAudienceBuckets = Partial<Record<DialogueAudience, string[]>> & {
  /** Jim's reaction when the player lays 3 or 4 aces. */
  aces?: string[];
  /** Jim's reaction when the player's lay is worth 30 or more points. */
  niceCards?: string[];
  /** Jim's reaction when the player's lay is worth under 30 points. */
  smallPlay?: string[];
};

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

const BUNDLED_DIALOGUE = bundledDialogue as PlayerDialogueCatalog;

/** Live catalog. Starts from the bundled fallback, then swaps to the static JSON. */
export let PLAYER_DIALOGUE: PlayerDialogueCatalog = BUNDLED_DIALOGUE;

export function isPlayerDialogueCatalog(value: unknown): value is PlayerDialogueCatalog {
  if (!value || typeof value !== "object") return false;
  const catalog = value as Partial<PlayerDialogueCatalog>;
  return Boolean(catalog.shirley && catalog.jim && catalog.exchanges && catalog.titleIdleDefaults);
}

/** Replace the in-memory catalog after loading the static JSON file. */
export function setPlayerDialogueCatalog(catalog: PlayerDialogueCatalog): void {
  PLAYER_DIALOGUE = catalog;
}

export function bundledPlayerDialogue(): PlayerDialogueCatalog {
  return BUNDLED_DIALOGUE;
}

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

export type JimPlayReactionKind = "aces" | "niceCards" | "smallPlay";

const JIM_PLAY_REACTION_FALLBACK: Record<JimPlayReactionKind, string> = {
  aces: "Ohhhh Danny, what a play.",
  niceCards: "Those are some nice cards",
  smallPlay: "There ya go, Danny.",
};

/** Pick Jim's React line for the player's latest lay. */
export function pickJimPlayReaction(kind: JimPlayReactionKind): string {
  const lines = PLAYER_DIALOGUE.jim.React?.[kind] ?? [];
  return pickRandom(lines, JIM_PLAY_REACTION_FALLBACK[kind]);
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

const TITLE_BANTER_ACTION_ORDER: DialogueAction[] = [
  DialogueAction.Idle,
  DialogueAction.Opening,
  DialogueAction.OpeningPlay,
  DialogueAction.YourTurn,
  DialogueAction.Taunt,
  DialogueAction.Draw,
  DialogueAction.DrawDiscard,
  DialogueAction.Play,
  DialogueAction.Discard,
  DialogueAction.OneCard,
  DialogueAction.Groan,
  DialogueAction.Win,
  DialogueAction.Lose,
  DialogueAction.React,
];

function turnKey(turn: Pick<DialogueTurn, "speaker" | "text">): string {
  return `${turn.speaker}:${turn.text}`;
}

function soloTurnsFor(speaker: DialogueSpeaker, seen: Set<string>): DialogueTurn[] {
  const turns: DialogueTurn[] = [];
  for (const action of TITLE_BANTER_ACTION_ORDER) {
    const buckets = bucketsFor(speaker, action);
    for (const audience of Object.values(DialogueAudience)) {
      for (const text of buckets[audience] ?? []) {
        const turn = { speaker, audience, text };
        const key = turnKey(turn);
        if (seen.has(key)) continue;
        seen.add(key);
        turns.push(turn);
      }
    }
  }
  return turns;
}

/** Every catalog line, Idle first, then the rest of the back-and-forth. */
export function titleBanterSequence(): TitleIdleLine[] {
  const turns: TitleIdleLine[] = [];
  const seen = new Set<string>();
  const add = (turn: TitleIdleLine) => {
    const key = turnKey(turn);
    if (seen.has(key)) return;
    seen.add(key);
    turns.push(turn);
  };

  for (const action of TITLE_BANTER_ACTION_ORDER) {
    for (const exchange of exchangesFor(action)) {
      for (const turn of exchange.turns) add(turn);
    }
  }

  const shirleySolos = soloTurnsFor(DialogueSpeaker.Shirley, seen);
  const jimSolos = soloTurnsFor(DialogueSpeaker.Jim, seen);
  const soloCount = Math.max(shirleySolos.length, jimSolos.length);
  for (let i = 0; i < soloCount; i++) {
    if (shirleySolos[i]) turns.push(shirleySolos[i]!);
    if (jimSolos[i]) turns.push(jimSolos[i]!);
  }

  const defaults = titleIdleDefaults();
  if (turns.length === 0) {
    turns.push(
      { speaker: DialogueSpeaker.Shirley, audience: DialogueAudience.ToMe, text: defaults[DialogueSpeaker.Shirley] },
      { speaker: DialogueSpeaker.Jim, audience: DialogueAudience.ToMe, text: defaults[DialogueSpeaker.Jim] },
    );
  }
  return turns;
}
