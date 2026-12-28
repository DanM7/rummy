export type {
  AceRulesConfig,
  MeldRulesConfig,
  PlayersRulesConfig,
  RankPointsConfig,
  RulesConfig,
  ScoreFormulaId,
  ScoringRulesConfig,
  TurnRulesConfig,
} from "./rules-config.js";
export { defaultGrandparentsRules, mergeRules } from "./rules-config.js";

export type { PlayerAction, GameState, RoundState, TurnPhase } from "./game-types.js";

export type { ValidMeld, ValidRunResult, ValidSetResult } from "./meld.js";
export {
  canLayOffOnMeld,
  findLayOffTarget,
  orderMeldKeysForDisplay,
  validateMeldGroup,
  validateRun,
  validateSet,
} from "./meld.js";

export {
  deadwoodCardPoints,
  meldCardPoints,
  scoreDeadwood,
  scoreMelds,
  scoreOwnedTableCards,
  scoreRoundForSeat,
} from "./scoring.js";

export {
  createInitialGame,
  dealNextRound,
  dealRound,
  describeCard,
  cardCanBePlayed,
  canTakeDiscardDepth,
  emptyMeldsRecord,
  emptyMetaRecord,
  emptyOwnersRecord,
  peekPiles,
  reduceGame,
} from "./engine.js";
