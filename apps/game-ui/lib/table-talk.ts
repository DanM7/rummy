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

export function bubbleBackground(seat: number): string {
  return seat === SHIRLEY_SEAT ? SHIRLEY_BUBBLE : JIM_BUBBLE;
}
