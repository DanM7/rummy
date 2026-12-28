import type { Card, Rank } from "@rummy/card-engine";
import { deserializeCard } from "@rummy/card-engine";
import type { RulesConfig } from "./rules-config.js";

export interface ValidSetResult {
  kind: "set";
  rank: Rank;
}

export interface ValidRunResult {
  kind: "run";
  suit: Card["suit"];
  aceModesByCardKey: Record<string, "low" | "high">;
}

export type ValidMeld = ValidSetResult | ValidRunResult;

function baseSequenceRank(rank: Rank, _rules: RulesConfig): number | null {
  switch (rank) {
    case "A":
      return null;
    case "J":
      return 11;
    case "Q":
      return 12;
    case "K":
      return 13;
    default:
      return Number(rank);
  }
}

/** Enumerate Ace mode assignments for sequence validation. */
function* aceAssignments(keys: string[]): Generator<Record<string, "low" | "high">> {
  const aceKeys = keys.filter((k) => deserializeCard(k).rank === "A");
  const n = aceKeys.length;
  const total = 1 << n;
  for (let mask = 0; mask < total; mask++) {
    const map: Record<string, "low" | "high"> = {};
    for (let i = 0; i < n; i++) {
      map[aceKeys[i]] = (mask >> i) & 1 ? "high" : "low";
    }
    yield map;
  }
}

function sequenceValueForCard(
  key: string,
  aceModes: Record<string, "low" | "high">,
  rules: RulesConfig,
): number {
  const card = deserializeCard(key);
  if (card.rank !== "A") {
    const v = baseSequenceRank(card.rank, rules);
    if (v === null) throw new Error("unreachable");
    return v;
  }
  const mode = aceModes[key];
  if (mode === "low") return rules.scoring.ace.lowRunSequenceRank;
  return rules.scoring.ace.highRunSequenceRank;
}

export function validateSet(keys: string[], rules: RulesConfig): ValidSetResult | null {
  if (keys.length < rules.melds.minSetSize) return null;
  const cards = keys.map(deserializeCard);
  if (!rules.melds.setsRequireSameRank) return null;
  const rank = cards[0]?.rank;
  if (!rank || cards.some((c) => c.rank !== rank)) return null;
  if (rules.melds.setsRequireDistinctSuits) {
    const suits = new Set(cards.map((c) => c.suit));
    if (suits.size !== cards.length) return null;
  }
  return { kind: "set", rank };
}

export function validateRun(keys: string[], rules: RulesConfig): ValidRunResult | null {
  if (keys.length < rules.melds.minRunLength) return null;
  const cards = keys.map(deserializeCard);
  if (rules.melds.runsRequireSameSuit) {
    const suit = cards[0]?.suit;
    if (!suit || cards.some((c) => c.suit !== suit)) return null;
  }
  const suit = cards[0].suit;

  for (const aceModes of aceAssignments(keys)) {
    const values = keys.map((k) => sequenceValueForCard(k, aceModes, rules));
    const sorted = [...values].sort((a, b) => a - b);
    const distinct = new Set(sorted);
    if (distinct.size !== sorted.length) continue;

    let consecutive = true;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] !== sorted[i - 1] + 1) {
        consecutive = false;
        break;
      }
    }
    if (!consecutive) continue;

    if (rules.melds.disallowWraparoundRuns) {
      const spansAcrossKingAceTwo =
        keys.some((k) => deserializeCard(k).rank === "K") &&
        keys.some((k) => deserializeCard(k).rank === "A") &&
        keys.some((k) => deserializeCard(k).rank === "2");
      if (spansAcrossKingAceTwo) {
        continue;
      }
    }

    const aceModesByCardKey: Record<string, "low" | "high"> = {};
    for (const k of keys) {
      if (deserializeCard(k).rank === "A") aceModesByCardKey[k] = aceModes[k];
    }
    return { kind: "run", suit, aceModesByCardKey };
  }

  return null;
}

export function validateMeldGroup(keys: string[], rules: RulesConfig): ValidMeld | null {
  const run = validateRun(keys, rules);
  if (run) return run;
  const set = validateSet(keys, rules);
  return set;
}

/** True when `addKeys` extend an existing meld into another legal meld. */
export function canLayOffOnMeld(
  meldKeys: string[],
  addKeys: string[],
  rules: RulesConfig,
): ValidMeld | null {
  if (addKeys.length === 0) return null;
  const combined = [...meldKeys, ...addKeys];
  if (new Set(combined).size !== combined.length) return null;
  return validateMeldGroup(combined, rules);
}

export function findLayOffTarget(
  melds: Record<number, string[][]>,
  addKeys: string[],
  rules: RulesConfig,
): { targetSeat: number; meldIndex: number; meta: ValidMeld } | null {
  const matches: { targetSeat: number; meldIndex: number; meta: ValidMeld }[] = [];
  for (const [seatKey, groups] of Object.entries(melds)) {
    const targetSeat = Number(seatKey);
    for (let meldIndex = 0; meldIndex < groups.length; meldIndex++) {
      const meta = canLayOffOnMeld(groups[meldIndex] ?? [], addKeys, rules);
      if (meta) matches.push({ targetSeat, meldIndex, meta });
    }
  }
  return matches.find((match) => match.meta.kind === "run") ?? matches[0] ?? null;
}

const SUIT_SORT_ORDER: Record<Card["suit"], number> = {
  clubs: 0,
  diamonds: 1,
  hearts: 2,
  spades: 3,
};

/**
 * Returns card keys in display order: ascending sequence for runs (using the same
 * Ace low/high semantics as validation), clubs→spades for sets. Unknown / invalid
 * groups fall back to lexicographic key order.
 */
function fallbackRunRank(key: string, keys: string[], rules: RulesConfig): number {
  const card = deserializeCard(key);
  if (card.rank !== "A") {
    const value = baseSequenceRank(card.rank, rules);
    return value ?? 99;
  }
  const hasTwo = keys.some((other) => deserializeCard(other).rank === "2");
  const hasKing = keys.some((other) => deserializeCard(other).rank === "K");
  if (hasTwo && !hasKing) return rules.scoring.ace.lowRunSequenceRank;
  if (hasKing && !hasTwo) return rules.scoring.ace.highRunSequenceRank;
  return rules.scoring.ace.lowRunSequenceRank;
}

export function orderMeldKeysForDisplay(keys: string[], rules: RulesConfig): string[] {
  const meld = validateMeldGroup(keys, rules);
  if (!meld) {
    const cards = keys.map(deserializeCard);
    const sameSuit = cards.length > 0 && cards.every((card) => card.suit === cards[0]?.suit);
    const sameRank = cards.length > 0 && cards.every((card) => card.rank === cards[0]?.rank);
    if (sameSuit && !sameRank) {
      return [...keys].sort((a, b) => fallbackRunRank(a, keys, rules) - fallbackRunRank(b, keys, rules));
    }
    if (sameRank) {
      return [...keys].sort((a, b) => {
        const ca = deserializeCard(a);
        const cb = deserializeCard(b);
        const sa = SUIT_SORT_ORDER[ca.suit] ?? 99;
        const sb = SUIT_SORT_ORDER[cb.suit] ?? 99;
        if (sa !== sb) return sa - sb;
        return a.localeCompare(b);
      });
    }
    return [...keys].sort((a, b) => a.localeCompare(b));
  }
  if (meld.kind === "set") {
    return [...keys].sort((a, b) => {
      const ca = deserializeCard(a);
      const cb = deserializeCard(b);
      const sa = SUIT_SORT_ORDER[ca.suit] ?? 99;
      const sb = SUIT_SORT_ORDER[cb.suit] ?? 99;
      if (sa !== sb) return sa - sb;
      return a.localeCompare(b);
    });
  }
  const aceModes: Record<string, "low" | "high"> = {};
  for (const k of keys) {
    if (deserializeCard(k).rank === "A") {
      aceModes[k] = meld.aceModesByCardKey[k] ?? "low";
    }
  }
  return [...keys].sort(
    (a, b) => sequenceValueForCard(a, aceModes, rules) - sequenceValueForCard(b, aceModes, rules),
  );
}
