import type { RoundState } from "@rummy/rummy-rules";

/**
 * Cards this seat played, grouped for display.
 * Lay-offs stay on the laying player's side instead of joining the host meld.
 */
export function meldsOwnedBySeat(round: RoundState, seat: number): string[][] {
  const owned: string[][] = [];
  const seatOrder = [seat, ...Object.keys(round.melds).map(Number).filter((n) => n !== seat)];

  for (const meldSeat of seatOrder) {
    const groups = round.melds[meldSeat] ?? [];
    const owners = round.meldOwners?.[meldSeat];
    for (let i = 0; i < groups.length; i++) {
      const keys = groups[i] ?? [];
      const mine = keys.filter((_, j) => (owners?.[i]?.[j] ?? meldSeat) === seat);
      if (mine.length > 0) owned.push(mine);
    }
  }

  return owned;
}
