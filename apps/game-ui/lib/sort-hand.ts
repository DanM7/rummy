/** Spades, then Hearts, then Diamonds, then Clubs. */
const SUIT_ORDER: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 };

/** Smallest to largest, Ace high. */
const RANK_ORDER_ACE_HIGH: Record<string, number> = {
  "2": 0,
  "3": 1,
  "4": 2,
  "5": 3,
  "6": 4,
  "7": 5,
  "8": 6,
  "9": 7,
  "10": 8,
  J: 9,
  Q: 10,
  K: 11,
  A: 12,
};

const RANK_VALUE: Record<string, number> = {
  A: 14,
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  "10": 10,
  J: 11,
  Q: 12,
  K: 13,
};

export type HandSortMode = "none" | "suit" | "value" | "organize";

function parseCardKey(key: string): { rank: string; suit: string } {
  return { rank: key.slice(0, -1), suit: key.slice(-1) };
}

function compareSuitThenRank(a: string, b: string): number {
  const ca = parseCardKey(a);
  const cb = parseCardKey(b);
  const sa = SUIT_ORDER[ca.suit] ?? 99;
  const sb = SUIT_ORDER[cb.suit] ?? 99;
  if (sa !== sb) return sa - sb;
  const ra = RANK_ORDER_ACE_HIGH[ca.rank] ?? -1;
  const rb = RANK_ORDER_ACE_HIGH[cb.rank] ?? -1;
  return ra - rb;
}

function compareRankThenSuit(a: string, b: string): number {
  const ca = parseCardKey(a);
  const cb = parseCardKey(b);
  const ra = RANK_ORDER_ACE_HIGH[ca.rank] ?? -1;
  const rb = RANK_ORDER_ACE_HIGH[cb.rank] ?? -1;
  if (ra !== rb) return ra - rb;
  const sa = SUIT_ORDER[ca.suit] ?? 99;
  const sb = SUIT_ORDER[cb.suit] ?? 99;
  return sa - sb;
}

type RunGroup = { keys: string[] };

function consecutiveChains(values: number[]): number[][] {
  if (values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const chains: number[][] = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = chains[chains.length - 1];
    if (sorted[i] === prev[prev.length - 1] + 1) prev.push(sorted[i]);
    else chains.push([sorted[i]]);
  }
  return chains;
}

/** Maximal same-suit consecutive groups of 2+ cards. Ace sits under a 2, otherwise high beside a King. */
function findSuitRuns(suitKeys: string[]): RunGroup[] {
  const byValue = new Map<number, string>();
  let aceKey: string | undefined;
  for (const key of suitKeys) {
    const { rank } = parseCardKey(key);
    if (rank === "A") aceKey = key;
    else byValue.set(RANK_VALUE[rank] ?? -1, key);
  }

  const chains = consecutiveChains([...byValue.keys()].filter((v) => v > 0));
  if (aceKey) {
    const lowChain = chains.find((chain) => chain[0] === 2);
    const highChain = chains.find((chain) => chain[chain.length - 1] === 13);
    const useLow = Boolean(lowChain) && (!highChain || lowChain!.length >= highChain.length);
    if (useLow && lowChain) lowChain.unshift(1);
    else if (highChain) highChain.push(14);
  }

  const runs: RunGroup[] = [];
  for (const chain of chains) {
    if (chain.length < 2) continue;
    const keys = chain.map((value) => (value === 1 || value === 14 ? aceKey! : byValue.get(value)!));
    runs.push({ keys });
  }
  return runs;
}

function runAnchorRank(group: RunGroup): number {
  const first = parseCardKey(group.keys[0]);
  if (first.rank === "A" && group.keys.some((key) => parseCardKey(key).rank === "2")) return -1;
  return RANK_ORDER_ACE_HIGH[first.rank] ?? -1;
}

function runAnchorSuit(group: RunGroup): number {
  return SUIT_ORDER[parseCardKey(group.keys[0]).suit] ?? 99;
}

function takeRankFromPool(pool: string[], rank: string): string[] {
  const taken = pool.filter((key) => parseCardKey(key).rank === rank).sort(compareRankThenSuit);
  for (const key of taken) {
    const ix = pool.indexOf(key);
    if (ix !== -1) pool.splice(ix, 1);
  }
  return taken;
}

/**
 * Keep a possible run in sequence, and park same-rank leftovers on the outside
 * so a set stays visible too (9C 9H 10H instead of 9H 10H 9C).
 */
function attachSetMates(runKeys: string[], pool: string[]): string[] {
  const startRank = parseCardKey(runKeys[0]).rank;
  const endRank = parseCardKey(runKeys[runKeys.length - 1]).rank;
  const before = takeRankFromPool(pool, startRank);
  const after = endRank === startRank ? [] : takeRankFromPool(pool, endRank);

  const middle: string[] = [];
  for (let i = 1; i < runKeys.length - 1; i++) {
    middle.push(...takeRankFromPool(pool, parseCardKey(runKeys[i]).rank), runKeys[i]);
  }

  return [...before, runKeys[0], ...middle, runKeys[runKeys.length - 1], ...after];
}

/**
 * Rank 2–A, then Spade / Heart / Diamond / Club, except possible runs stay
 * together in sequence (so 7H 8H sit beside each other instead of 7H 8S 8H).
 * Same-rank leftovers sit beside the matching run card so a possible set stays
 * visible as well.
 */
export function organizeHandKeys(keys: string[]): string[] {
  const bySuit = new Map<string, string[]>();
  for (const key of keys) {
    const { suit } = parseCardKey(key);
    const list = bySuit.get(suit) ?? [];
    list.push(key);
    bySuit.set(suit, list);
  }

  const used = new Set<string>();
  const runs: RunGroup[] = [];
  for (const suitKeys of bySuit.values()) {
    for (const run of findSuitRuns(suitKeys)) {
      runs.push(run);
      for (const key of run.keys) used.add(key);
    }
  }

  const leftovers = keys.filter((key) => !used.has(key));
  runs.sort((a, b) => {
    const ra = runAnchorRank(a);
    const rb = runAnchorRank(b);
    if (ra !== rb) return ra - rb;
    return runAnchorSuit(a) - runAnchorSuit(b);
  });

  const attachedRuns = runs.map((run) => ({
    keys: attachSetMates(run.keys, leftovers),
    rank: runAnchorRank(run),
    suit: runAnchorSuit(run),
  }));

  leftovers.sort(compareRankThenSuit);

  type Item = { keys: string[]; rank: number; suit: number };

  const items: Item[] = [
    ...attachedRuns,
    ...leftovers.map((key) => {
      const { rank, suit } = parseCardKey(key);
      return {
        keys: [key],
        rank: RANK_ORDER_ACE_HIGH[rank] ?? -1,
        suit: SUIT_ORDER[suit] ?? 99,
      };
    }),
  ];

  items.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.suit - b.suit;
  });

  return items.flatMap((item) => item.keys);
}

/** Returns a new array; `none` preserves engine order. */
export function sortHandKeys(keys: string[], mode: HandSortMode): string[] {
  if (mode === "none") return keys;
  if (mode === "organize") return organizeHandKeys(keys);
  const copy = [...keys];
  copy.sort(mode === "suit" ? compareSuitThenRank : compareRankThenSuit);
  return copy;
}
