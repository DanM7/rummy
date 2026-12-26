import { deserializeCard } from "@rummy/card-engine";
import {
  cardCanBePlayed,
  findLayOffTarget,
  scoreMelds,
  validateMeldGroup,
  type RulesConfig,
} from "@rummy/rummy-rules";
import {
  DialogueAction,
  pickPersonaDialogue,
  type AiDecisionPayload,
  type AiPersonaDefinition,
  type AiTurnHistoryEntry,
  type VisibleGameSnapshot,
} from "@rummy/shared-types";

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

function findMeldIncludingKey(
  hand: string[],
  mustInclude: string,
  rules: RulesConfig,
): string[][] {
  if (!hand.includes(mustInclude)) return [];
  const minLen = Math.min(rules.melds.minRunLength, rules.melds.minSetSize);
  const others = hand.filter((k) => k !== mustInclude);
  for (let len = Math.min(hand.length, 7); len >= minLen; len--) {
    const need = len - 1;
    for (const rest of combinationsOf(others, need)) {
      const group = [mustInclude, ...rest];
      if (validateMeldGroup(group, rules)) return [group];
    }
  }
  return [];
}

/** Longest legal meld still sitting in the hand, or null. */
function findAnyMeld(hand: string[], rules: RulesConfig): string[] | null {
  const minLen = Math.min(rules.melds.minRunLength, rules.melds.minSetSize);
  for (let len = Math.min(hand.length, 7); len >= minLen; len--) {
    for (const group of combinationsOf(hand, len)) {
      if (validateMeldGroup(group, rules)) return group;
    }
  }
  return null;
}

function removeKeys(hand: string[], keys: string[]): string[] {
  const next = [...hand];
  for (const key of keys) {
    const ix = next.indexOf(key);
    if (ix !== -1) next.splice(ix, 1);
  }
  return next;
}

function penalty(cardKey: string): number {
  const rank = deserializeCard(cardKey).rank;
  if (rank === "A") return 15;
  if (rank === "K" || rank === "Q" || rank === "J" || rank === "10") return 10;
  return Number(rank);
}

function rankValue(cardKey: string): number {
  const rank = deserializeCard(cardKey).rank;
  if (rank === "A") return 1;
  if (rank === "J") return 11;
  if (rank === "Q") return 12;
  if (rank === "K") return 13;
  return Number(rank);
}

/** How many other cards in hand could still join this one in a meld. */
function connectionCount(cardKey: string, hand: string[]): number {
  const card = deserializeCard(cardKey);
  let n = 0;
  for (const otherKey of hand) {
    if (otherKey === cardKey) continue;
    const other = deserializeCard(otherKey);
    if (other.rank === card.rank) n += 2;
    else if (other.suit === card.suit && Math.abs(rankValue(otherKey) - rankValue(cardKey)) <= 2) n += 1;
  }
  return n;
}

function rankOf(cardKey: string): string {
  return deserializeCard(cardKey).rank;
}

function isAce(cardKey: string): boolean {
  return rankOf(cardKey) === "A";
}

function isHighCard(cardKey: string): boolean {
  const rank = rankOf(cardKey);
  return rank === "A" || rank === "K" || rank === "Q" || rank === "J" || rank === "10";
}

function isShirley(persona: AiPersonaDefinition): boolean {
  return /shirley/i.test(persona.displayName) || /shirley/i.test(persona.id);
}

export function discardPileFromSnapshot(snapshot: VisibleGameSnapshot): string[] {
  if (snapshot.discardKeys && snapshot.discardKeys.length > 0) return snapshot.discardKeys;
  return snapshot.discardTop ? [snapshot.discardTop] : [];
}

function rankCount(keys: string[], rank: string): number {
  return keys.filter((key) => rankOf(key) === rank).length;
}

function suitOf(cardKey: string): string {
  return deserializeCard(cardKey).suit;
}

function pileTop(discardPile: string[]): string | undefined {
  return discardPile[discardPile.length - 1];
}

/**
 * True when tossing this card would gift a meld.
 * A matching rank on top of the pile lets the next player scoop both cards
 * with one more of that rank; two already in the pile is an even louder gift.
 */
export function discardGiftsMeld(cardKey: string, discardPile: string[]): boolean {
  const rank = rankOf(cardKey);
  const already = rankCount(discardPile, rank);
  if (already >= 2) return true;
  if (already >= 1) return true;
  const top = pileTop(discardPile);
  if (!top) return false;
  if (suitOf(top) === suitOf(cardKey) && Math.abs(rankValue(top) - rankValue(cardKey)) <= 2) {
    return true;
  }
  return false;
}

/** Higher means more likely another player can use the card immediately. */
export function discardDanger(cardKey: string, discardPile: string[]): number {
  let danger = 0;
  if (discardGiftsMeld(cardKey, discardPile)) danger += 8;
  const top = pileTop(discardPile);
  if (top && rankOf(top) === rankOf(cardKey)) danger += 6;
  if (rankCount(discardPile, rankOf(cardKey)) >= 1) danger += 3;
  if (isAce(cardKey)) danger += 2;
  if (isHighCard(cardKey)) danger += 1;
  return danger;
}

export function personaHoldsCard(
  cardKey: string,
  discardPile: string[],
  persona: AiPersonaDefinition,
): boolean {
  if (discardGiftsMeld(cardKey, discardPile)) return true;
  if (isAce(cardKey) && isShirley(persona)) return true;
  return false;
}

function compareDiscardCandidates(a: string, b: string, hand: string[], discardPile: string[]): number {
  const byDanger = discardDanger(a, discardPile) - discardDanger(b, discardPile);
  if (byDanger !== 0) return byDanger;
  const byLink = connectionCount(a, hand) - connectionCount(b, hand);
  if (byLink !== 0) return byLink;
  const byPenalty = penalty(a) - penalty(b);
  if (byPenalty !== 0) return byPenalty;
  const byHigh = Number(isHighCard(a)) - Number(isHighCard(b));
  if (byHigh !== 0) return byHigh;
  return a.localeCompare(b);
}

/** Pick a discard that respects Lady Octopus / Poppa Jim table sense. */
export function chooseSafeDiscard(params: {
  hand: string[];
  melds: Record<number, string[][]>;
  rules: RulesConfig;
  discardPile: string[];
  persona: AiPersonaDefinition;
}): string {
  const { hand, melds, rules, discardPile, persona } = params;
  const unplayable = hand.filter((key) => !cardCanBePlayed(hand, key, melds, rules));
  const pool = unplayable.length > 0 ? unplayable : hand;
  const safe = pool.filter((key) => !personaHoldsCard(key, discardPile, persona));
  const pickFrom = safe.length > 0 ? safe : pool;
  return [...pickFrom].sort((a, b) => compareDiscardCandidates(a, b, hand, discardPile))[0] ?? hand[0];
}

export function enforceSafePlayDecision(
  decision: AiDecisionPayload,
  params: {
    persona: AiPersonaDefinition;
    rules: RulesConfig;
    snapshot: VisibleGameSnapshot;
  },
): AiDecisionPayload {
  if (decision.phaseContext !== "play") return decision;
  const { persona, rules, snapshot } = params;
  let hand = [...snapshot.yourHandKeys];
  for (const group of decision.melds) {
    hand = removeKeys(hand, group);
  }
  for (const group of decision.layOffs ?? []) {
    hand = removeKeys(hand, group);
  }
  if (hand.length === 0) return decision;

  const discardPile = discardPileFromSnapshot(snapshot);
  const preferred = decision.discardCardKey;
  const preferredOk =
    hand.includes(preferred) &&
    !cardCanBePlayed(hand, preferred, snapshot.meldsByPlayer, rules) &&
    !personaHoldsCard(preferred, discardPile, persona);

  if (preferredOk) return decision;

  return {
    ...decision,
    discardCardKey: chooseSafeDiscard({
      hand,
      melds: snapshot.meldsByPlayer,
      rules,
      discardPile,
      persona,
    }),
  };
}

function collectLayOffs(
  hand: string[],
  melds: Record<number, string[][]>,
  rules: RulesConfig,
): { layOffs: string[][]; hand: string[]; melds: Record<number, string[][]> } {
  const layOffs: string[][] = [];
  let nextHand = [...hand];
  const nextMelds: Record<number, string[][]> = Object.fromEntries(
    Object.entries(melds).map(([seat, groups]) => [Number(seat), groups.map((group) => [...group])]),
  );

  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const key of [...nextHand]) {
      const target = findLayOffTarget(nextMelds, [key], rules);
      if (!target) continue;
      layOffs.push([key]);
      nextHand = removeKeys(nextHand, [key]);
      const group = nextMelds[target.targetSeat] ?? [];
      group[target.meldIndex] = [...(group[target.meldIndex] ?? []), key];
      nextMelds[target.targetSeat] = group;
      progressed = true;
    }
  }

  return { layOffs, hand: nextHand, melds: nextMelds };
}

function spokenLine(persona: AiPersonaDefinition, phase: "draw" | "play", notable: boolean): string {
  if (phase === "draw") {
    return pickPersonaDialogue(persona, notable ? DialogueAction.DrawDiscard : DialogueAction.Draw);
  }
  return pickPersonaDialogue(persona, notable ? DialogueAction.Play : DialogueAction.Discard);
}

function cloneMelds(melds: Record<number, string[][]>): Record<number, string[][]> {
  return Object.fromEntries(
    Object.entries(melds).map(([seat, groups]) => [Number(seat), groups.map((group) => [...group])]),
  );
}

/** Greedy meld + lay-off pass used to score a discard pickup. */
function playOutHand(
  hand: string[],
  melds: Record<number, string[][]>,
  rules: RulesConfig,
  seat: number,
): { points: number; hand: string[]; melds: Record<number, string[][]> } {
  let nextHand = [...hand];
  const nextMelds = cloneMelds(melds);
  const laid: string[][] = [];
  const metas = [];

  for (let guard = 0; guard < 8; guard++) {
    const meld = findAnyMeld(nextHand, rules);
    if (!meld) break;
    const meta = validateMeldGroup(meld, rules);
    if (!meta) break;
    laid.push(meld);
    metas.push(meta);
    nextHand = removeKeys(nextHand, meld);
    nextMelds[seat] = [...(nextMelds[seat] ?? []), meld];
  }

  const laidOff = collectLayOffs(nextHand, nextMelds, rules);
  nextHand = laidOff.hand;
  const layoffPoints = laidOff.layOffs.flat().reduce((sum, key) => sum + penalty(key), 0);
  return {
    points: scoreMelds(metas, laid, rules) + layoffPoints,
    hand: nextHand,
    melds: laidOff.melds,
  };
}

function isJim(persona: AiPersonaDefinition): boolean {
  return /jim/i.test(persona.displayName) || /jim/i.test(persona.id);
}

/**
 * Choose a discard pickup depth when the pile can score points.
 * Shirley refuses a deep scoop that leaves a fistful of extra cards;
 * Jim will take that risk for a meld.
 */
export function chooseDiscardPickup(params: {
  hand: string[];
  discardPile: string[];
  melds: Record<number, string[][]>;
  rules: RulesConfig;
  persona: AiPersonaDefinition;
  seat: number;
}): { take: boolean; depth: number; points: number } {
  const { hand, discardPile, melds, rules, persona, seat } = params;
  if (discardPile.length === 0) return { take: false, depth: 1, points: 0 };

  const maxDepth = rules.turn.discardDeepPickupContract ? discardPile.length : 1;
  let best: { depth: number; points: number; extra: number; leftover: number } | null = null;

  for (let depth = 1; depth <= maxDepth; depth++) {
    const taken = discardPile.slice(-depth);
    const deepest = taken[0];
    if (!deepest) continue;
    const nextHand = [...hand, ...taken];
    if (depth > 1 && !cardCanBePlayed(nextHand, deepest, melds, rules)) continue;
    if (depth === 1 && !cardCanBePlayed(nextHand, deepest, melds, rules)) continue;

    const played = playOutHand(nextHand, melds, rules, seat);
    if (played.points <= 0) continue;
    const leftover = Math.max(0, played.hand.length - 1);
    const extra = Math.max(0, taken.length - 1);
    if (!best || played.points > best.points || (played.points === best.points && extra < best.extra)) {
      best = { depth, points: played.points, extra, leftover };
    }
  }

  if (!best) return { take: false, depth: 1, points: 0 };

  if (isShirley(persona)) {
    const tooManyExtras = best.extra >= 4 || best.leftover >= hand.length + 4;
    if (tooManyExtras && best.points < 30) return { take: false, depth: 1, points: 0 };
    if (best.extra >= 6) return { take: false, depth: 1, points: 0 };
  } else if (!isJim(persona) && best.extra >= 7 && best.points < 25) {
    return { take: false, depth: 1, points: 0 };
  }

  return { take: true, depth: best.depth, points: best.points };
}

export function enforceDrawDecision(
  decision: AiDecisionPayload,
  params: {
    persona: AiPersonaDefinition;
    rules: RulesConfig;
    snapshot: VisibleGameSnapshot;
  },
): AiDecisionPayload {
  if (decision.phaseContext !== "draw") return decision;
  const pickup = chooseDiscardPickup({
    hand: params.snapshot.yourHandKeys,
    discardPile: discardPileFromSnapshot(params.snapshot),
    melds: params.snapshot.meldsByPlayer,
    rules: params.rules,
    persona: params.persona,
    seat: params.snapshot.currentPlayerSeat,
  });
  if (pickup.take) {
    return {
      ...decision,
      phaseContext: "draw",
      drawChoice: "take_discard",
      discardTakeDepth: pickup.depth,
      dialogue: decision.dialogue ?? spokenLine(params.persona, "draw", true),
    };
  }
  return {
    ...decision,
    phaseContext: "draw",
    drawChoice: "draw_stock",
    discardTakeDepth: undefined,
    dialogue: decision.drawChoice === "take_discard" ? spokenLine(params.persona, "draw", false) : decision.dialogue,
  };
}

/** Offline-safe fallback useful for demos when `OPENAI_API_KEY` is unset. */
export function heuristicDecision(params: {
  persona: AiPersonaDefinition;
  rules: RulesConfig;
  snapshot: VisibleGameSnapshot;
  history: AiTurnHistoryEntry[];
  phaseContext: "draw" | "play";
}): AiDecisionPayload {
  const { snapshot, phaseContext, persona, rules } = params;

  void params.history;

  if (phaseContext === "draw") {
    const pickup = chooseDiscardPickup({
      hand: snapshot.yourHandKeys,
      discardPile: discardPileFromSnapshot(snapshot),
      melds: snapshot.meldsByPlayer,
      rules,
      persona,
      seat: snapshot.currentPlayerSeat,
    });

    return {
      phaseContext: "draw",
      drawChoice: pickup.take ? "take_discard" : "draw_stock",
      discardTakeDepth: pickup.take ? pickup.depth : undefined,
      dialogue: spokenLine(persona, "draw", pickup.take),
    };
  }

  let hand = [...snapshot.yourHandKeys];
  const melds: string[][] = [];
  const tableMelds: Record<number, string[][]> = Object.fromEntries(
    Object.entries(snapshot.meldsByPlayer).map(([seat, groups]) => [
      Number(seat),
      groups.map((group) => [...group]),
    ]),
  );
  const contract = snapshot.discardContractKey;
  if (contract) {
    const required = findMeldIncludingKey(hand, contract, rules);
    if (required.length > 0) {
      melds.push(required[0]);
      hand = removeKeys(hand, required[0]);
    } else if (findLayOffTarget(tableMelds, [contract], rules)) {
      // Contract can be satisfied by laying the deepest pickup onto a table meld.
    }
  }

  for (let guard = 0; guard < 4; guard++) {
    const meld = findAnyMeld(hand, rules);
    if (!meld) break;
    melds.push(meld);
    hand = removeKeys(hand, meld);
    const seat = snapshot.currentPlayerSeat;
    tableMelds[seat] = [...(tableMelds[seat] ?? []), meld];
  }

  const laid = collectLayOffs(hand, tableMelds, rules);
  hand = laid.hand;

  const discardCardKey =
    hand.length > 0
      ? chooseSafeDiscard({
          hand,
          melds: laid.melds,
          rules,
          discardPile: discardPileFromSnapshot(snapshot),
          persona,
        })
      : snapshot.yourHandKeys[0];

  return {
    phaseContext: "play",
    melds,
    layOffs: laid.layOffs,
    discardCardKey,
    dialogue: spokenLine(persona, "play", melds.length > 0 || laid.layOffs.length > 0),
  };
}
