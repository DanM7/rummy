import { scoreMelds, type GameState } from "@rummy/rummy-rules";
import {
  DialogueAction,
  DialogueAudience,
  DialogueSpeaker,
  dialogueLines,
  pickDialogue,
} from "@rummy/shared-types";

export const SHIRLEY_SEAT = 1;
export const JIM_SEAT = 2;

/** Light washes of the kitchen sprites' shirt colors. */
export const SHIRLEY_BUBBLE = "#d4a198";
export const JIM_BUBBLE = "#b7c48f";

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

export function bubbleBackground(seat: number): string {
  return seat === SHIRLEY_SEAT ? SHIRLEY_BUBBLE : JIM_BUBBLE;
}
