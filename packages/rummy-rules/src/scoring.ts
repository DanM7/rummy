import { deserializeCard } from "@rummy/card-engine";
import type { RulesConfig } from "./rules-config.js";
import type { ValidMeld } from "./meld.js";

function rankPenaltyOrMeldPoints(cardKey: string, rules: RulesConfig): number {
  const { rank } = deserializeCard(cardKey);
  if (rank === "A") return rules.scoring.ace.unmeldedPenaltyPerAce;
  if (rank === "10" || rank === "J" || rank === "Q" || rank === "K") {
    return rules.scoring.ranks.tenJackQueenKingPoints;
  }
  return rules.scoring.ranks.numeric2356789Points;
}

function meldPointsForCard(cardKey: string, meld: ValidMeld, rules: RulesConfig): number {
  const { rank } = deserializeCard(cardKey);
  if (rank !== "A") {
    return rankPenaltyOrMeldPoints(cardKey, rules);
  }
  if (meld.kind === "set") {
    return rules.scoring.ace.setMeldPointsPerAce;
  }
  const mode = meld.aceModesByCardKey[cardKey];
  return mode === "high"
    ? rules.scoring.ace.highRunMeldPointsPerAce
    : rules.scoring.ace.lowRunMeldPointsPerAce;
}

/** Face / penalty value of a card still in hand. */
export function deadwoodCardPoints(cardKey: string, rules: RulesConfig): number {
  return rankPenaltyOrMeldPoints(cardKey, rules);
}

/** Points this card contributes inside a validated meld. */
export function meldCardPoints(cardKey: string, meld: ValidMeld, rules: RulesConfig): number {
  return meldPointsForCard(cardKey, meld, rules);
}

/** Points earned from melds laid by this seat during the round. */
export function scoreMelds(metas: ValidMeld[], flatKeysPerGroup: string[][], rules: RulesConfig): number {
  let total = 0;
  for (let gi = 0; gi < metas.length; gi++) {
    const meta = metas[gi];
    if (!meta) continue;
    const keys = flatKeysPerGroup[gi];
    for (const key of keys) {
      total += meldPointsForCard(key, meta, rules);
    }
  }
  return total;
}

/** Penalties from cards left in hand when the round ends. */
export function scoreDeadwood(handKeys: string[], rules: RulesConfig): number {
  return handKeys.reduce((sum, key) => sum + rankPenaltyOrMeldPoints(key, rules), 0);
}

export function scoreOwnedTableCards(params: {
  seat: number;
  melds: Record<number, string[][]>;
  meldMetas: Record<number, ValidMeld[]>;
  meldOwners?: Record<number, number[][]>;
  rules: RulesConfig;
}): number {
  const { seat, melds, meldMetas, meldOwners, rules } = params;
  let total = 0;
  for (const seatKey of Object.keys(melds)) {
    const meldSeat = Number(seatKey);
    const groups = melds[meldSeat] ?? [];
    const metas = meldMetas[meldSeat] ?? [];
    const owners = meldOwners?.[meldSeat];
    for (let i = 0; i < groups.length; i++) {
      const keys = groups[i] ?? [];
      const meta = metas[i];
      if (!meta) continue;
      const cardOwners = owners?.[i];
      for (let j = 0; j < keys.length; j++) {
        const owner = cardOwners?.[j] ?? meldSeat;
        if (owner === seat) total += meldPointsForCard(keys[j], meta, rules);
      }
    }
  }
  return total;
}

export function scoreRoundForSeat(params: {
  melds: string[][];
  meldMetas: ValidMeld[];
  handRemainingKeys: string[];
  rules: RulesConfig;
  seat?: number;
  tableMelds?: Record<number, string[][]>;
  tableMetas?: Record<number, ValidMeld[]>;
  meldOwners?: Record<number, number[][]>;
}): number {
  const { melds, handRemainingKeys, rules, meldMetas } = params;
  const earned =
    params.seat !== undefined && params.tableMelds && params.tableMetas
      ? scoreOwnedTableCards({
          seat: params.seat,
          melds: params.tableMelds,
          meldMetas: params.tableMetas,
          meldOwners: params.meldOwners,
          rules,
        })
      : scoreMelds(meldMetas, melds, rules);
  const penalty = scoreDeadwood(handRemainingKeys, rules);
  return earned - penalty;
}
