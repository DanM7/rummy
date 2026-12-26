import type { RulesConfig } from "./rules-config.js";
import type { ValidMeld } from "./meld.js";

export type TurnPhase = "draw" | "play";

export interface RoundState {
  hands: string[][];
  stock: string[];
  discard: string[];
  melds: Record<number, string[][]>;
  meldMetas: Record<number, ValidMeld[]>;
  /** Parallel to `melds`: seat that played each card, so lay-offs score for that player. */
  meldOwners?: Record<number, number[][]>;
  currentPlayer: number;
  phase: TurnPhase;
  /**
   * True on a freshly dealt hand until the first draw.
   * The opening player may lay melds from the dealt hand before drawing.
   */
  openingPlay?: boolean;
  /** Card drawn this turn, if any */
  pendingDraw?: string;
  drewFromStock?: boolean;
  /**
   * Deepest card taken from the discard pile this turn (among the segment picked).
   * While still in hand, player may not discard to end the turn (house rule).
   */
  discardContractKey?: string;
  /** Table state from just before a deep discard pickup, used to undo an unfinished contract. */
  discardPickupUndo?: {
    hands: string[][];
    discard: string[];
    melds: Record<number, string[][]>;
    meldMetas: Record<number, ValidMeld[]>;
    meldOwners?: Record<number, number[][]>;
  };
}

export interface GameState {
  rules: RulesConfig;
  round: RoundState;
  scores: number[];
  log: string[];
  /** True after the hand is scored and before the next deal. */
  roundComplete?: boolean;
}

export type PlayerAction =
  | { type: "DRAW_STOCK" }
  /** Take the top `depth` cards (1 = top only). Deepest taken may be under discard contract. */
  | { type: "TAKE_DISCARD"; depth: number }
  | { type: "LAY_MELDS"; groups: string[][] }
  /** Add one or more hand cards onto an existing table meld. Target is optional; the engine finds a fit. */
  | { type: "LAY_OFF"; cardKeys: string[]; targetSeat?: number; meldIndex?: number }
  | { type: "DISCARD"; cardKey: string };
