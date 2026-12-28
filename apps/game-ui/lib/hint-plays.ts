import { deserializeCard } from "@rummy/card-engine";
import {
  canTakeDiscardDepth,
  findLayOffTarget,
  meldCardPoints,
  validateMeldGroup,
  type RulesConfig,
} from "@rummy/rummy-rules";

export const HINT_COLORS = ["orange", "purple", "lightblue", "yellow"] as const;
export type HintColor = (typeof HINT_COLORS)[number];

export type HintPlay = {
  handKeys: string[];
  discardKeys: string[];
  points: number;
  source: "hand" | "discard";
};

export type HintResult = {
  plays: HintPlay[];
  highlightDraw: boolean;
  highlightDiscard: boolean;
};

export type HintQuery = {
  hand: string[];
  discard: string[];
  melds: Record<number, string[][]>;
  rules: RulesConfig;
  phase: "draw" | "play";
};

function rankOf(cardKey: string): string {
  return deserializeCard(cardKey).rank;
}

function suitOf(cardKey: string): string {
  return deserializeCard(cardKey).suit;
}

function sequenceRank(rank: string, aceMode: "low" | "high" | null, rules: RulesConfig): number {
  if (rank === "A") {
    return aceMode === "high" ? rules.scoring.ace.highRunSequenceRank : rules.scoring.ace.lowRunSequenceRank;
  }
  if (rank === "J") return 11;
  if (rank === "Q") return 12;
  if (rank === "K") return 13;
  return Number(rank);
}

function meldPoints(keys: string[], rules: RulesConfig): number {
  const meta = validateMeldGroup(keys, rules);
  if (!meta) return 0;
  return keys.reduce((sum, key) => sum + meldCardPoints(key, meta, rules), 0);
}

function uniqueKey(keys: string[]): string {
  return [...keys].sort((a, b) => a.localeCompare(b)).join("|");
}

/** Maximal legal sets: 3 or 4 cards of one rank with distinct suits. */
function findSets(keys: string[], rules: RulesConfig): string[][] {
  if (!rules.melds.setsRequireSameRank) return [];
  const byRank = new Map<string, string[]>();
  for (const key of keys) {
    const rank = rankOf(key);
    const list = byRank.get(rank) ?? [];
    list.push(key);
    byRank.set(rank, list);
  }

  const sets: string[][] = [];
  for (const group of byRank.values()) {
    const distinct: string[] = [];
    const seenSuits = new Set<string>();
    for (const key of group) {
      const suit = suitOf(key);
      if (rules.melds.setsRequireDistinctSuits && seenSuits.has(suit)) continue;
      seenSuits.add(suit);
      distinct.push(key);
    }
    if (distinct.length >= rules.melds.minSetSize && validateMeldGroup(distinct, rules)) {
      sets.push(distinct);
    }
  }
  return sets;
}

function maximalRunsFromValues(
  valueToKey: Map<number, string>,
  minLen: number,
): string[][] {
  const values = [...valueToKey.keys()].sort((a, b) => a - b);
  if (values.length === 0) return [];
  const runs: string[][] = [];
  let chain = [values[0]];
  const flush = () => {
    if (chain.length >= minLen) {
      runs.push(chain.map((value) => valueToKey.get(value)!));
    }
  };
  for (let i = 1; i < values.length; i++) {
    if (values[i] === chain[chain.length - 1] + 1) chain.push(values[i]);
    else {
      flush();
      chain = [values[i]];
    }
  }
  flush();
  return runs;
}

/** Maximal same-suit runs, treating Ace as low, high, or unused. */
function findRuns(keys: string[], rules: RulesConfig): string[][] {
  if (!rules.melds.runsRequireSameSuit) return [];
  const bySuit = new Map<string, string[]>();
  for (const key of keys) {
    const suit = suitOf(key);
    const list = bySuit.get(suit) ?? [];
    list.push(key);
    bySuit.set(suit, list);
  }

  const found = new Map<string, string[]>();
  for (const suitKeys of bySuit.values()) {
    const aceKey = suitKeys.find((key) => rankOf(key) === "A");
    const others = suitKeys.filter((key) => rankOf(key) !== "A");
    const aceModes: Array<"low" | "high" | null> = aceKey ? [null, "low", "high"] : [null];

    for (const aceMode of aceModes) {
      const valueToKey = new Map<number, string>();
      for (const key of others) {
        valueToKey.set(sequenceRank(rankOf(key), null, rules), key);
      }
      if (aceKey && aceMode) {
        valueToKey.set(sequenceRank("A", aceMode, rules), aceKey);
      }
      for (const run of maximalRunsFromValues(valueToKey, rules.melds.minRunLength)) {
        if (!validateMeldGroup(run, rules)) continue;
        found.set(uniqueKey(run), run);
      }
    }
  }
  return [...found.values()];
}

export function findMeldsInCards(keys: string[], rules: RulesConfig): string[][] {
  return [...findSets(keys, rules), ...findRuns(keys, rules)];
}

function* combinationsOf<T>(items: T[], k: number): Generator<T[]> {
  if (k === 0) {
    yield [];
    return;
  }
  if (items.length < k) return;
  const [head, ...rest] = items;
  for (const tail of combinationsOf(rest, k - 1)) {
    yield [head, ...tail];
  }
  yield* combinationsOf(rest, k);
}

function findLayOffs(hand: string[], melds: Record<number, string[][]>, rules: RulesConfig): string[][] {
  const plays: string[][] = [];
  const seen = new Set<string>();
  const maxLen = Math.min(hand.length, 6);
  for (let len = maxLen; len >= 1; len--) {
    for (const group of combinationsOf(hand, len)) {
      if (validateMeldGroup(group, rules)) continue;
      if (!findLayOffTarget(melds, group, rules)) continue;
      const id = uniqueKey(group);
      if (seen.has(id)) continue;
      seen.add(id);
      plays.push(group);
    }
  }
  return plays;
}

function playUsesAny(playKeys: string[], pool: Set<string>): boolean {
  return playKeys.some((key) => pool.has(key));
}

function discardPlays(query: HintQuery): HintPlay[] {
  const { hand, discard, melds, rules, phase } = query;
  if (phase !== "draw" || discard.length === 0) return [];

  const maxDepth = rules.turn.discardDeepPickupContract ? discard.length : 1;
  const plays: HintPlay[] = [];
  const seen = new Set<string>();

  for (let depth = 1; depth <= maxDepth; depth++) {
    const taken = discard.slice(-depth);
    const deepest = taken[0];
    if (!deepest) continue;
    const nextHand = [...hand, ...taken];
    if (!canTakeDiscardDepth(hand, discard, depth, melds, rules)) continue;

    const takenSet = new Set(taken);
    const meldGroups = findMeldsInCards(nextHand, rules).filter((group) => playUsesAny(group, takenSet));
    for (const group of meldGroups) {
      const id = uniqueKey(group);
      if (seen.has(id)) continue;
      seen.add(id);
      plays.push({
        handKeys: group.filter((key) => hand.includes(key)),
        discardKeys: group.filter((key) => takenSet.has(key)),
        points: meldPoints(group, rules),
        source: "discard",
      });
    }

    for (const group of findLayOffs(nextHand, melds, rules)) {
      if (!playUsesAny(group, takenSet)) continue;
      const id = `layoff:${uniqueKey(group)}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const target = findLayOffTarget(melds, group, rules);
      const points = target
        ? group.reduce((sum, key) => sum + meldCardPoints(key, target.meta, rules), 0)
        : 0;
      plays.push({
        handKeys: group.filter((key) => hand.includes(key)),
        discardKeys: group.filter((key) => takenSet.has(key)),
        points,
        source: "discard",
      });
    }
  }

  return plays;
}

function handPlays(query: HintQuery): HintPlay[] {
  const { hand, melds, rules } = query;
  const plays: HintPlay[] = [];
  for (const group of findMeldsInCards(hand, rules)) {
    plays.push({
      handKeys: group,
      discardKeys: [],
      points: meldPoints(group, rules),
      source: "hand",
    });
  }
  for (const group of findLayOffs(hand, melds, rules)) {
    const target = findLayOffTarget(melds, group, rules);
    plays.push({
      handKeys: group,
      discardKeys: [],
      points: target
        ? group.reduce((sum, key) => sum + meldCardPoints(key, target.meta, rules), 0)
        : 0,
      source: "hand",
    });
  }
  return plays;
}

function comparePlays(a: HintPlay, b: HintPlay): number {
  if (b.points !== a.points) return b.points - a.points;
  if (a.source !== b.source) return a.source === "hand" ? -1 : 1;
  const aSize = a.handKeys.length + a.discardKeys.length;
  const bSize = b.handKeys.length + b.discardKeys.length;
  return bSize - aSize;
}

function cardsOf(play: HintPlay): string[] {
  return [...play.handKeys, ...play.discardKeys];
}

/** Best disjoint plays from the current hand and, on a draw, the discard pile. */
export function findHintPlays(query: HintQuery): HintResult {
  const candidates = [...handPlays(query), ...discardPlays(query)].sort(comparePlays);
  const used = new Set<string>();
  const plays: HintPlay[] = [];

  for (const play of candidates) {
    const keys = cardsOf(play);
    if (keys.length === 0) continue;
    if (keys.some((key) => used.has(key))) continue;
    plays.push(play);
    for (const key of keys) used.add(key);
  }

  const noPlays = plays.length === 0;
  return {
    plays,
    highlightDraw: noPlays && query.phase === "draw",
    highlightDiscard: noPlays && query.phase === "play",
  };
}

export function hintColorForIndex(index: number): HintColor {
  return HINT_COLORS[index % HINT_COLORS.length];
}

export function hintHighlights(result: HintResult): {
  hand: Record<string, HintColor>;
  discard: Record<string, HintColor>;
  draw: boolean;
  discardButton: boolean;
} {
  const hand: Record<string, HintColor> = {};
  const discard: Record<string, HintColor> = {};
  result.plays.forEach((play, index) => {
    const color = hintColorForIndex(index);
    for (const key of play.handKeys) hand[key] = color;
    for (const key of play.discardKeys) discard[key] = color;
  });
  return {
    hand,
    discard,
    draw: result.highlightDraw,
    discardButton: result.highlightDiscard,
  };
}
