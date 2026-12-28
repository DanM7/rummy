/**
 * Fully serializable rule configuration — defaults match the “Grandparents Edition” prompt.
 * Nothing here is immutable at runtime; consumers merge overrides explicitly.
 */

export type ScoreFormulaId = "meld_minus_unmelded_penalties";

export interface AceRulesConfig {
  /** Sequence rank when Ace participates as low end (e.g. A-2-3). */
  lowRunSequenceRank: number;
  /** Meld points contributed per Ace participating as low-run Ace. */
  lowRunMeldPointsPerAce: number;
  /** Sequence rank when Ace participates as high end (e.g. Q-K-A). */
  highRunSequenceRank: number;
  /** Meld points contributed per Ace participating as high-run Ace. */
  highRunMeldPointsPerAce: number;
  /** Meld points per Ace inside a valid set. */
  setMeldPointsPerAce: number;
  /** Penalty points per Ace remaining unmelded when scoring the round. */
  unmeldedPenaltyPerAce: number;
}

export interface RankPointsConfig {
  /** Applies to ranks 2–9 inclusive when appearing inside melds / penalties. */
  numeric2356789Points: number;
  /** Applies to 10, J, Q, K when appearing inside melds / penalties. */
  tenJackQueenKingPoints: number;
}

export interface MeldRulesConfig {
  minRunLength: number;
  minSetSize: number;
  runsRequireSameSuit: boolean;
  setsRequireSameRank: boolean;
  setsRequireDistinctSuits: boolean;
  disallowWraparoundRuns: boolean;
}

export interface TurnRulesConfig {
  /** When true, the card drawn at the start of the turn may be discarded immediately. */
  allowDiscardImmediatelyAfterPickup: boolean;
  /**
   * When true: take 1..n cards from the top of the discard pile (depth in `TAKE_DISCARD`).
   * The top card may be taken only when it can be used in a play. Taking two or more cards
   * requires playing the deepest card that turn. If it is still unplayed at discard, the pickup
   * and any table plays from that turn are put back.
   * When false: only the top discard may be taken, and only when it can be used in a play.
   */
  discardDeepPickupContract: boolean;
}

export interface ScoringRulesConfig {
  formula: ScoreFormulaId;
  allowNegativeGameTotals: boolean;
  ace: AceRulesConfig;
  ranks: RankPointsConfig;
}

export interface PlayersRulesConfig {
  /** Seats at the table (fixed three-player edition). */
  seatCount: number;
  initialHandSize: number;
}

export interface RulesConfig {
  meta: { schemaVersion: number };
  players: PlayersRulesConfig;
  melds: MeldRulesConfig;
  turn: TurnRulesConfig;
  scoring: ScoringRulesConfig;
}

export function defaultGrandparentsRules(): RulesConfig {
  return {
    meta: { schemaVersion: 1 },
    players: {
      seatCount: 3,
      initialHandSize: 7,
    },
    melds: {
      minRunLength: 3,
      minSetSize: 3,
      runsRequireSameSuit: true,
      setsRequireSameRank: true,
      setsRequireDistinctSuits: true,
      disallowWraparoundRuns: true,
    },
    turn: {
      allowDiscardImmediatelyAfterPickup: true,
      discardDeepPickupContract: true,
    },
    scoring: {
      formula: "meld_minus_unmelded_penalties",
      allowNegativeGameTotals: true,
      ace: {
        lowRunSequenceRank: 1,
        lowRunMeldPointsPerAce: 5,
        highRunSequenceRank: 14,
        highRunMeldPointsPerAce: 15,
        setMeldPointsPerAce: 15,
        unmeldedPenaltyPerAce: 15,
      },
      ranks: {
        numeric2356789Points: 5,
        tenJackQueenKingPoints: 10,
      },
    },
  };
}

/** Deep merge for toggles coming from UI settings panels. */
export function mergeRules(base: RulesConfig, patch: Partial<RulesConfig>): RulesConfig {
  return {
    meta: { ...base.meta, ...patch.meta },
    players: { ...base.players, ...patch.players },
    melds: { ...base.melds, ...patch.melds },
    turn: {
      ...base.turn,
      ...patch.turn,
    },
    scoring: {
      ...base.scoring,
      ...patch.scoring,
      ace: { ...base.scoring.ace, ...patch.scoring?.ace },
      ranks: { ...base.scoring.ranks, ...patch.scoring?.ranks },
    },
  };
}
