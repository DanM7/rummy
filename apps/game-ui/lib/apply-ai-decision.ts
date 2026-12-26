import type { GameState } from "@rummy/rummy-rules";
import { cardCanBePlayed, findLayOffTarget, reduceGame, validateMeldGroup } from "@rummy/rummy-rules";
import { chooseSafeDiscard, personaHoldsCard } from "@rummy/ai-opponents";
import type { AiDecisionPayload, AiPersonaDefinition } from "@rummy/shared-types";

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

function findAnyMeld(hand: string[], rules: GameState["rules"]): string[] | null {
  const minLen = Math.min(rules.melds.minRunLength, rules.melds.minSetSize);
  for (let len = Math.min(hand.length, 7); len >= minLen; len--) {
    for (const group of combinationsOf(hand, len)) {
      if (validateMeldGroup(group, rules)) return group;
    }
  }
  return null;
}

/** Lay every remaining meld and lay-off so a playable card is never discarded. */
function playAllPossibleCards(state: GameState): GameState {
  let next = state;
  const seat = next.round.currentPlayer;

  for (let guard = 0; guard < 12; guard++) {
    if (next.round.phase !== "play" || next.round.currentPlayer !== seat) return next;
    const hand = next.round.hands[seat] ?? [];
    const meld = findAnyMeld(hand, next.rules);
    if (meld) {
      const laid = reduceGame(next, { type: "LAY_MELDS", groups: [meld] });
      if (laid.log.at(-1)?.startsWith("Illegal move")) break;
      next = laid;
      continue;
    }

    const layKey = hand.find((key) => findLayOffTarget(next.round.melds, [key], next.rules));
    if (layKey) {
      const laid = reduceGame(next, { type: "LAY_OFF", cardKeys: [layKey] });
      if (laid.log.at(-1)?.startsWith("Illegal move")) break;
      next = laid;
      continue;
    }
    break;
  }

  return next;
}

function fallbackDiscard(
  state: GameState,
  preferred: string,
  persona?: AiPersonaDefinition,
): string | undefined {
  const seat = state.round.currentPlayer;
  const hand = state.round.hands[seat] ?? [];
  if (hand.length === 0) return undefined;
  const preferredInHand = hand.includes(preferred);
  const preferredPlayable =
    preferredInHand && cardCanBePlayed(hand, preferred, state.round.melds, state.rules);
  const preferredHeld =
    Boolean(persona) && preferredInHand && personaHoldsCard(preferred, state.round.discard, persona!);
  if (preferredInHand && !preferredPlayable && !preferredHeld) {
    return preferred;
  }
  if (persona) {
    return chooseSafeDiscard({
      hand,
      melds: state.round.melds,
      rules: state.rules,
      discardPile: state.round.discard,
      persona,
    });
  }
  return (
    hand.find((key) => !cardCanBePlayed(hand, key, state.round.melds, state.rules)) ??
    (hand.includes(preferred) ? preferred : hand[hand.length - 1])
  );
}

export function applyAiDraw(state: GameState, decision: AiDecisionPayload): GameState {
  const round = state.round;
  if (round.phase !== "draw" || decision.phaseContext !== "draw") return state;
  if (decision.drawChoice === "take_discard") {
    const max = round.discard.length;
    const raw = decision.discardTakeDepth ?? 1;
    const depth = Math.min(Math.max(1, Math.floor(raw)), Math.max(1, max));
    const taken = reduceGame(state, { type: "TAKE_DISCARD", depth });
    if (taken.log.at(-1)?.startsWith("Illegal move")) {
      return reduceGame(state, { type: "DRAW_STOCK" });
    }
    return taken;
  }
  return reduceGame(state, { type: "DRAW_STOCK" });
}

/** Melds and lay-offs only, so the table can update before the discard. */
export function applyAiTablePlays(state: GameState, decision: AiDecisionPayload): GameState {
  if (state.round.phase !== "play" || decision.phaseContext !== "play") return state;
  let next = state;
  if (decision.melds.length > 0) {
    next = reduceGame(next, { type: "LAY_MELDS", groups: decision.melds });
  }
  for (const group of decision.layOffs ?? []) {
    if (next.round.phase !== "play") return next;
    next = reduceGame(next, { type: "LAY_OFF", cardKeys: group });
  }
  next = playAllPossibleCards(next);
  const contract = next.round.discardContractKey;
  const seat = next.round.currentPlayer;
  const hand = next.round.hands[seat] ?? [];
  if (contract && hand.includes(contract)) {
    const meld = findMeldIncludingContract(hand, contract, next.rules);
    if (meld) {
      next = reduceGame(next, { type: "LAY_MELDS", groups: [meld] });
    } else if (findLayOffTarget(next.round.melds, [contract], next.rules)) {
      next = reduceGame(next, { type: "LAY_OFF", cardKeys: [contract] });
    }
    next = playAllPossibleCards(next);
  }
  return next;
}

function findMeldIncludingContract(
  hand: string[],
  mustInclude: string,
  rules: GameState["rules"],
): string[] | null {
  const minLen = Math.min(rules.melds.minRunLength, rules.melds.minSetSize);
  for (let len = Math.min(hand.length, 7); len >= minLen; len--) {
    for (const group of combinationsOf(hand, len)) {
      if (group.includes(mustInclude) && validateMeldGroup(group, rules)) return group;
    }
  }
  return null;
}

export function applyAiDiscard(
  state: GameState,
  decision: AiDecisionPayload,
  persona?: AiPersonaDefinition,
): GameState {
  const seat = state.round.currentPlayer;
  if (state.round.phase !== "play" || decision.phaseContext !== "play") return state;
  if (state.round.currentPlayer !== seat) return state;
  const contract = state.round.discardContractKey;
  const hand = state.round.hands[seat] ?? [];
  const preferred =
    contract && decision.discardCardKey === contract
      ? (hand.find((key) => key !== contract) ?? decision.discardCardKey)
      : decision.discardCardKey;
  const discardKey = fallbackDiscard(state, preferred, persona);
  if (!discardKey) return state;
  if (contract && discardKey === contract && hand.some((key) => key !== contract)) {
    const other = hand.find((key) => key !== contract);
    if (other) return reduceGame(state, { type: "DISCARD", cardKey: other });
  }
  return reduceGame(state, { type: "DISCARD", cardKey: discardKey });
}

export function applyAiPayload(
  state: GameState,
  decision: AiDecisionPayload,
  persona?: AiPersonaDefinition,
): GameState {
  if (state.round.phase === "draw" && decision.phaseContext === "draw") {
    return applyAiDraw(state, decision);
  }
  if (state.round.phase === "play" && decision.phaseContext === "play") {
    return applyAiDiscard(applyAiTablePlays(state, decision), decision, persona);
  }
  return state;
}
