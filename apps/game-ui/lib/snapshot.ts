import type { GameState } from "@rummy/rummy-rules";
import type { VisibleGameSnapshot } from "@rummy/shared-types";

export function buildVisibleSnapshot(
  state: GameState,
  viewerSeat: number,
): VisibleGameSnapshot {
  const round = state.round;
  const top = round.discard[round.discard.length - 1] ?? null;
  const contract =
    viewerSeat === round.currentPlayer ? (round.discardContractKey ?? null) : null;
  return {
    stockRemaining: round.stock.length,
    discardTop: top,
    discardPileDepth: round.discard.length,
    discardKeys: [...round.discard],
    discardContractKey: contract,
    meldsByPlayer: round.melds,
    yourHandKeys: round.hands[viewerSeat] ?? [],
    currentPlayerSeat: round.currentPlayer,
    seatCount: state.rules.players.seatCount,
  };
}
