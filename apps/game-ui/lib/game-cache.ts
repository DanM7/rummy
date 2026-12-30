import type { GameState, RulesConfig } from "@rummy/rummy-rules";
import type { AiPersonaDefinition, AiTurnHistoryEntry } from "@rummy/shared-types";
import type { SeatRoundReview } from "@/lib/round-review";
import type { OpponentSpeed } from "@/lib/table-talk";

export const GAME_CACHE_KEY = "rummy-with-my-grandparents.game";
export const GAME_CACHE_VERSION = 1;

export type CachedRoundReview = {
  open: boolean;
  awaitingReview: boolean;
  scores: number[];
  winnerSeat?: number;
  seats: SeatRoundReview[];
  roundScores?: number[][];
};

export type CachedGameState = {
  rules: RulesConfig;
  game: GameState;
  winningScore: number;
  roundReview: CachedRoundReview;
  personas: AiPersonaDefinition[];
  history: AiTurnHistoryEntry[];
  dialogue: Record<number, string | undefined>;
  chat: { seat: number; text: string }[];
  opponentSpeed: OpponentSpeed;
  tableActive: boolean;
  openingPlayAnnounced: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value) || !isRecord(value.round) || !isRecord(value.rules)) return false;
  const round = value.round;
  return (
    Array.isArray(round.hands) &&
    Array.isArray(round.stock) &&
    Array.isArray(round.discard) &&
    isRecord(round.melds) &&
    typeof round.currentPlayer === "number" &&
    (round.phase === "draw" || round.phase === "play") &&
    Array.isArray(value.scores) &&
    Array.isArray(value.log)
  );
}

/** True when a persisted blob looks like a playable table, not a truncated write. */
export function isCachedGameState(value: unknown): value is CachedGameState {
  if (!isRecord(value)) return false;
  return (
    isGameState(value.game) &&
    isRecord(value.rules) &&
    typeof value.winningScore === "number" &&
    isRecord(value.roundReview) &&
    Array.isArray(value.personas) &&
    Array.isArray(value.history) &&
    isRecord(value.dialogue) &&
    Array.isArray(value.chat) &&
    (value.opponentSpeed === 1 || value.opponentSpeed === 2 || value.opponentSpeed === 3) &&
    typeof value.tableActive === "boolean" &&
    typeof value.openingPlayAnnounced === "boolean"
  );
}
