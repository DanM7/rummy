/**
 * Human-readable persona text consumed by AI prompts (not enforced at runtime beyond typing).
 */
export interface AiPersonaDefinition {
  id: string;
  displayName: string;
  portraitEmoji: string;
  /** Free-form personality notes for dialogue (e.g. "sarcastic grandpa"). */
  personalityPrompt: string;
  /** Free-form play tendencies for decisions (e.g. "risk-averse, hoards aces"). */
  playStylePrompt: string;
}

/** Serialized subset of game state exposed to AI clients. */
export interface VisibleGameSnapshot {
  stockRemaining: number;
  discardTop: string | null;
  discardPileDepth: number;
  /** Full discard pile, oldest first; last card is the top. Public table information. */
  discardKeys?: string[];
  /** Deepest discard pickup you must meld before discarding, if any (your turn / play phase). */
  discardContractKey?: string | null;
  meldsByPlayer: Record<number, string[][]>;
  /** Keys only — AI never receives hidden opponent hole cards beyond what's inferred. */
  yourHandKeys: string[];
  currentPlayerSeat: number;
  seatCount: number;
}

export interface AiTurnHistoryEntry {
  seat: number;
  summary: string;
}

/** Structured AI response — discriminated by engine phase for safer parsing. */
export type AiDecisionPayload =
  | {
      phaseContext: "draw";
      drawChoice: "draw_stock" | "take_discard";
      /** How many cards to take from the top of the discard (1 when omitted). Deepest becomes the meld contract. */
      discardTakeDepth?: number;
      dialogue?: string;
    }
  | {
      phaseContext: "play";
      melds: string[][];
      /** Cards to add onto existing table melds, one group per lay-off. */
      layOffs?: string[][];
      discardCardKey: string;
      dialogue?: string;
    };
