import { scoreMelds, scoreOwnedTableCards, type GameState } from "@rummy/rummy-rules";
import {
  DialogueAction,
  DialogueAudience,
  DialogueSpeaker,
  dialogueLines,
  pickDialogue,
  pickJimPlayReaction,
} from "@rummy/shared-types";

export const SHIRLEY_SEAT = 1;
export const JIM_SEAT = 2;

/** Light washes of the kitchen sprites' shirt colors, kept see-through over the table. */
export const SHIRLEY_BUBBLE = "rgba(212, 161, 152, 0.74)";
export const JIM_BUBBLE = "rgba(183, 196, 143, 0.74)";

export const JIM_BIG_MELD_GROANS = dialogueLines(
  DialogueSpeaker.Jim,
  DialogueAction.Groan,
  DialogueAudience.ToShirley,
);

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function pauseBetween(minMs: number, maxMs: number): Promise<void> {
  return sleep(minMs + Math.random() * (maxMs - minMs));
}

export type OpponentSpeed = 1 | 2 | 3;

/** 1x keeps the current table pace. 3x skips the waits so both opponents move immediately. */
export function pauseForSpeed(speed: OpponentSpeed, minMs: number, maxMs: number): Promise<void> {
  if (speed >= 3) return Promise.resolve();
  return pauseBetween(minMs / speed, maxMs / speed);
}

/**
 * Between-round chatter stays readable. Opponent speed only nudges the wait,
 * so 2x no longer halves the time between lines.
 * Instant AI turns are fine; a zero-delay talk loop freezes the table.
 */
export function pauseForBetweenRounds(speed: OpponentSpeed, minMs: number, maxMs: number): Promise<void> {
  const pace = speed <= 1 ? 1 : speed === 2 ? 1.25 : 1.5;
  return pauseBetween(minMs / pace, maxMs / pace);
}

/** Full speech-bubble fade: 3s at 1x, 2s at 2x, 1s at 3x. */
export function speechFadeMs(speed: OpponentSpeed): number {
  return Math.max(1000, Math.min(3000, 4000 - speed * 1000));
}

export function isKiddoTurnLine(text: string): boolean {
  return /your turn,?\s*kiddo/i.test(text);
}

export function pickJimGroan(): string {
  return pickDialogue(DialogueSpeaker.Jim, DialogueAction.Groan, DialogueAudience.ToShirley);
}

/** Points from meld groups this seat added between two snapshots. */
export function newlyLaidMeldPoints(before: GameState, after: GameState, seat: number): number {
  const beforeCount = before.round.melds[seat]?.length ?? 0;
  const groups = (after.round.melds[seat] ?? []).slice(beforeCount);
  const metas = (after.round.meldMetas[seat] ?? []).slice(beforeCount);
  return scoreMelds(metas, groups, after.rules);
}

function ownedTablePoints(game: GameState, seat: number): number {
  return scoreOwnedTableCards({
    seat,
    melds: game.round.melds,
    meldMetas: game.round.meldMetas,
    meldOwners: game.round.meldOwners,
    rules: game.rules,
  });
}

/** Points from every card this seat just put on the table, including lay-offs. */
export function newlyPlayedCardPoints(before: GameState, after: GameState, seat: number): number {
  return ownedTablePoints(after, seat) - ownedTablePoints(before, seat);
}

function isAceKey(cardKey: string): boolean {
  return cardKey.slice(0, -1) === "A";
}

/** True when this seat just laid a set of 3 or 4 aces. */
export function playLaidAceSet(before: GameState, after: GameState, seat: number): boolean {
  const beforeCount = before.round.melds[seat]?.length ?? 0;
  const newGroups = (after.round.melds[seat] ?? []).slice(beforeCount);
  return newGroups.some(
    (group) => (group.length === 3 || group.length === 4) && group.every(isAceKey),
  );
}

/** Jim's React line for the human player's latest lay. */
export function jimReactionForPlay(before: GameState, after: GameState, seat: number): string {
  if (playLaidAceSet(before, after, seat)) return pickJimPlayReaction("aces");
  if (newlyPlayedCardPoints(before, after, seat) >= 30) return pickJimPlayReaction("niceCards");
  return pickJimPlayReaction("smallPlay");
}

export function bubbleBackground(seat: number): string {
  return seat === SHIRLEY_SEAT ? SHIRLEY_BUBBLE : JIM_BUBBLE;
}
