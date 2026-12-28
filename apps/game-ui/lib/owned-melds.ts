import {
  defaultGrandparentsRules,
  orderMeldKeysForDisplay,
  validateMeldGroup,
  type RoundState,
  type RulesConfig,
} from "@rummy/rummy-rules";

function parseKey(cardKey: string): { rank: string; suit: string } {
  return { rank: cardKey.slice(0, -1), suit: cardKey.slice(-1) };
}

function rankValue(cardKey: string): number {
  const rank = parseKey(cardKey).rank;
  if (rank === "A") return 1;
  if (rank === "J") return 11;
  if (rank === "Q") return 12;
  if (rank === "K") return 13;
  return Number(rank);
}

/** True when layoff cards belong together as one run fragment or set fragment. */
function layoffCardsBelongTogether(keys: string[], rules?: RulesConfig): boolean {
  if (keys.length <= 1) return true;
  if (rules && validateMeldGroup(keys, rules)) return true;
  const cards = keys.map(parseKey);
  const sameRank = cards.every((card) => card.rank === cards[0]?.rank);
  if (sameRank) return true;
  const sameSuit = cards.every((card) => card.suit === cards[0]?.suit);
  if (!sameSuit) return false;
  const values = [...new Set(keys.map(rankValue))].sort((a, b) => a - b);
  if (values.length !== keys.length) return false;
  return values[values.length - 1]! - values[0]! === values.length - 1;
}

function splitStandaloneLayoffs(keys: string[], rules?: RulesConfig): string[][] {
  if (layoffCardsBelongTogether(keys, rules)) return [keys];
  return keys.map((key) => [key]);
}

/**
 * Cards this seat played, grouped for display.
 * Lay-offs stay on the laying player's side instead of joining the host meld.
 * Unrelated lay-offs stay as separate standalone groups.
 */
export function meldsOwnedBySeat(round: RoundState, seat: number, rules?: RulesConfig): string[][] {
  const owned: string[][] = [];
  const seatOrder = [seat, ...Object.keys(round.melds).map(Number).filter((n) => n !== seat)];

  for (const meldSeat of seatOrder) {
    const groups = round.melds[meldSeat] ?? [];
    const owners = round.meldOwners?.[meldSeat];
    for (let i = 0; i < groups.length; i++) {
      const keys = groups[i] ?? [];
      const displayRules = rules ?? defaultGrandparentsRules();
      const ordered = orderMeldKeysForDisplay(keys, displayRules);
      const mine = ordered.filter((key) => {
        const ix = keys.indexOf(key);
        return (owners?.[i]?.[ix] ?? meldSeat) === seat;
      });
      if (mine.length === 0) continue;
      if (meldSeat === seat) {
        owned.push(mine);
        continue;
      }
      owned.push(...splitStandaloneLayoffs(mine, rules));
    }
  }

  return owned;
}
