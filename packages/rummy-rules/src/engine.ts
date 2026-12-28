import {
  createStandardDeck,
  deserializeCard,
  serializeCard,
  shuffleCopy,
} from "@rummy/card-engine";
import type { RulesConfig } from "./rules-config.js";
import type { ValidMeld } from "./meld.js";
import { canLayOffOnMeld, findLayOffTarget, validateMeldGroup } from "./meld.js";
import { scoreRoundForSeat } from "./scoring.js";
import type { GameState, PlayerAction, RoundState } from "./game-types.js";

export function emptyMeldsRecord(seatCount: number): Record<number, string[][]> {
  return Object.fromEntries(Array.from({ length: seatCount }, (_, i) => [i, []]));
}

export function emptyMetaRecord(seatCount: number): Record<number, ValidMeld[]> {
  return Object.fromEntries(Array.from({ length: seatCount }, (_, i) => [i, []]));
}

export function emptyOwnersRecord(seatCount: number): Record<number, number[][]> {
  return Object.fromEntries(Array.from({ length: seatCount }, (_, i) => [i, []]));
}

export function dealRound(rules: RulesConfig, rng: () => number = Math.random): RoundState {
  const deck = shuffleCopy(createStandardDeck(), rng);
  const { seatCount, initialHandSize } = rules.players;
  const hands: string[][] = Array.from({ length: seatCount }, () => []);
  let idx = 0;
  const totalDeal = seatCount * initialHandSize;
  for (let i = 0; i < totalDeal; i++) {
    hands[i % seatCount].push(serializeCard(deck[idx++]));
  }
  /** Flip one card to open the discard pile after the deal. */
  const discard: string[] = [serializeCard(deck[idx++])];
  const stock = deck.slice(idx).map(serializeCard);
  return {
    hands,
    stock,
    discard,
    melds: emptyMeldsRecord(seatCount),
    meldMetas: emptyMetaRecord(seatCount),
    meldOwners: emptyOwnersRecord(seatCount),
    currentPlayer: 0,
    phase: "draw",
    openingPlay: true,
  };
}

export function createInitialGame(
  rules: RulesConfig,
  rng?: () => number,
): GameState {
  const round = dealRound(rules, rng);
  return {
    rules,
    round,
    scores: Array.from({ length: rules.players.seatCount }, () => 0),
    log: ["Round dealt."],
    roundComplete: false,
  };
}

/** Deal the next hand while keeping cumulative scores. */
export function dealNextRound(state: GameState, rng?: () => number): GameState {
  return {
    ...state,
    round: dealRound(state.rules, rng),
    roundComplete: false,
    log: [...state.log, "Round dealt."],
  };
}

function ensureSeat(hand: string[], keys: string[]): boolean {
  const bag = [...hand];
  for (const key of keys) {
    const ix = bag.indexOf(key);
    if (ix === -1) return false;
    bag.splice(ix, 1);
  }
  return true;
}

function *combinationsOf<T>(items: T[], k: number): Generator<T[]> {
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

function canMeldIncludingKey(
  hand: string[],
  mustInclude: string,
  rules: RulesConfig,
): boolean {
  if (!hand.includes(mustInclude)) return false;
  const minLen = Math.min(rules.melds.minRunLength, rules.melds.minSetSize);
  const others = hand.filter((k) => k !== mustInclude);
  for (let len = minLen; len <= hand.length; len++) {
    const need = len - 1;
    if (need > others.length) break;
    for (const rest of combinationsOf(others, need)) {
      if (validateMeldGroup([mustInclude, ...rest], rules)) return true;
    }
  }
  return false;
}

function canLayOffIncludingKey(
  hand: string[],
  key: string,
  melds: Record<number, string[][]>,
  rules: RulesConfig,
): boolean {
  if (!hand.includes(key)) return false;
  if (findLayOffTarget(melds, [key], rules)) return true;
  const others = hand.filter((k) => k !== key);
  for (let extra = 1; extra <= others.length; extra++) {
    for (const rest of combinationsOf(others, extra)) {
      if (findLayOffTarget(melds, [key, ...rest], rules)) return true;
    }
  }
  return false;
}

function canPlayKey(
  hand: string[],
  key: string,
  melds: Record<number, string[][]>,
  rules: RulesConfig,
): boolean {
  return canMeldIncludingKey(hand, key, rules) || canLayOffIncludingKey(hand, key, melds, rules);
}

/** True when this discard depth may be taken: the card that must be played has a legal play. */
export function canTakeDiscardDepth(
  hand: string[],
  discard: string[],
  depth: number,
  melds: Record<number, string[][]>,
  rules: RulesConfig,
): boolean {
  if (discard.length === 0) return false;
  const maxDepth = rules.turn.discardDeepPickupContract ? discard.length : 1;
  const take = Math.min(Math.max(1, Math.floor(depth)), maxDepth);
  if (take > discard.length) return false;
  const taken = discard.slice(-take);
  const required = taken[0];
  if (!required) return false;
  return canPlayKey([...hand, ...taken], required, melds, rules);
}

function cloneHands(hands: string[][]): string[][] {
  return hands.map((hand) => [...hand]);
}

function cloneMelds(melds: Record<number, string[][]>): Record<number, string[][]> {
  return Object.fromEntries(Object.entries(melds).map(([seat, groups]) => [Number(seat), groups.map((group) => [...group])]));
}

function cloneMetas(metas: Record<number, ValidMeld[]>): Record<number, ValidMeld[]> {
  return Object.fromEntries(
    Object.entries(metas).map(([seat, groups]) => [Number(seat), groups.map((meta) => ({ ...meta }))]),
  );
}

function cloneOwners(owners: Record<number, number[][]> | undefined): Record<number, number[][]> | undefined {
  if (!owners) return undefined;
  return Object.fromEntries(Object.entries(owners).map(([seat, rows]) => [Number(seat), rows.map((row) => [...row])]));
}

function snapshotDiscardPickup(round: RoundState): NonNullable<RoundState["discardPickupUndo"]> {
  return {
    hands: cloneHands(round.hands),
    discard: [...round.discard],
    melds: cloneMelds(round.melds),
    meldMetas: cloneMetas(round.meldMetas),
    meldOwners: cloneOwners(round.meldOwners),
  };
}

function ownersForSeat(round: RoundState, seat: number, groupCount: number, groupLengths: number[]): number[][] {
  const existing = round.meldOwners?.[seat];
  if (existing && existing.length === groupCount) return existing.map((row) => [...row]);
  return groupLengths.map((len) => Array.from({ length: len }, () => seat));
}

function completeRound(state: GameState, extraLog: string[]): GameState {
  const scored = scoreEndRound(state);
  return {
    ...scored,
    roundComplete: true,
    log: [...scored.log, ...extraLog],
  };
}

function finishIfHandEmpty(state: GameState, hands: string[][], discard: string[], seat: number): GameState | null {
  if ((hands[seat] ?? []).length > 0) return null;
  return completeRound(
    { ...state, round: { ...state.round, hands, discard } },
    [`Seat ${seat} went out.`],
  );
}

function scoreEndRound(state: GameState): GameState {
  const { rules, round } = state;
  const deltas = Array.from({ length: rules.players.seatCount }, (_, seat) =>
    scoreRoundForSeat({
      seat,
      melds: round.melds[seat] ?? [],
      meldMetas: round.meldMetas[seat] ?? [],
      tableMelds: round.melds,
      tableMetas: round.meldMetas,
      meldOwners: round.meldOwners,
      handRemainingKeys: round.hands[seat],
      rules,
    }),
  );
  const scores = state.scores.map((s, i) => {
    const next = s + deltas[i];
    return rules.scoring.allowNegativeGameTotals ? next : Math.max(0, next);
  });
  const log = [...state.log, `Round scored: ${deltas.join(", ")}`];
  return { ...state, scores, log };
}

export function reduceGame(state: GameState, action: PlayerAction): GameState {
  const rules = state.rules;
  const round = state.round;
  const seat = round.currentPlayer;
  const hand = round.hands[seat];

  const illegal = (msg: string): GameState => ({
    ...state,
    log: [...state.log, `Illegal move (${seat}): ${msg}`],
  });

  if (state.roundComplete) return illegal("round already scored");

  const openingTablePlay =
    Boolean(round.openingPlay) &&
    round.phase === "draw" &&
    (action.type === "LAY_MELDS" || action.type === "LAY_OFF");

  if (round.phase === "draw" && !openingTablePlay) {
    if (action.type === "DRAW_STOCK") {
      if (round.stock.length === 0) {
        return completeRound(state, ["Stock exhausted — scoring the hand."]);
      }
      const card = round.stock[round.stock.length - 1];
      const stock = round.stock.slice(0, -1);
      const hands = [...round.hands];
      hands[seat] = [...hand, card];
      return {
        ...state,
        round: {
          ...round,
          stock,
          hands,
          phase: "play",
          openingPlay: false,
          pendingDraw: card,
          drewFromStock: true,
          discardContractKey: undefined,
          discardPickupUndo: undefined,
        },
        log: [...state.log, `Seat ${seat} drew from stock.`],
      };
    }
    if (action.type === "TAKE_DISCARD") {
      if (round.discard.length === 0) return illegal("discard empty");
      const maxDepth = round.discard.length;
      const requested = action.depth;
      const depth = rules.turn.discardDeepPickupContract
        ? Math.min(Math.max(1, Math.floor(requested)), maxDepth)
        : 1;
      const taken = round.discard.slice(-depth);
      const discard = round.discard.slice(0, -depth);
      const hands = [...round.hands];
      const nextHand = [...hand, ...taken];
      hands[seat] = nextHand;
      const deepestTaken = taken[0];
      const topTaken = taken[taken.length - 1];
      /** Taking only the top card is an ordinary pickup. The meld contract starts when you dig deeper. */
      const deepPickup = rules.turn.discardDeepPickupContract && depth > 1;
      if (!canPlayKey(nextHand, deepestTaken, round.melds, rules)) {
        return illegal(
          deepPickup
            ? "must be able to meld deepest discard pickup"
            : "must be able to play the top discard",
        );
      }
      return {
        ...state,
        round: {
          ...round,
          discard,
          hands,
          phase: "play",
          openingPlay: false,
          pendingDraw: topTaken,
          drewFromStock: false,
          discardContractKey: deepPickup ? deepestTaken : undefined,
          discardPickupUndo: deepPickup ? snapshotDiscardPickup(round) : undefined,
        },
        log: [
          ...state.log,
          `Seat ${seat} took ${depth} from discard (${deepestTaken} is deepest).`,
        ],
      };
    }
    return illegal("must draw stock or take discard");
  }

  // phase play, or opening melds from the dealt hand before the first draw
  if (action.type === "LAY_MELDS") {
    const combinedKeys = action.groups.flat();
    const uniq = new Set(combinedKeys);
    if (uniq.size !== combinedKeys.length) return illegal("duplicate cards across melds");

    if (!ensureSeat(hand, combinedKeys)) return illegal("cards must come from hand");

    const metas: ValidMeld[] = [];
    for (const group of action.groups) {
      const meta = validateMeldGroup(group, rules);
      if (!meta) return illegal(`invalid meld ${group.join(",")}`);
      metas.push(meta);
    }

    const hands = [...round.hands];
    const nextHand = [...hand];
    for (const key of combinedKeys) {
      const ix = nextHand.indexOf(key);
      if (ix !== -1) nextHand.splice(ix, 1);
    }
    hands[seat] = nextHand;

    const melds = { ...round.melds };
    melds[seat] = [...(melds[seat] ?? []), ...action.groups];
    const meldMetas = { ...round.meldMetas };
    meldMetas[seat] = [...(meldMetas[seat] ?? []), ...metas];
    const meldOwners = { ...(round.meldOwners ?? emptyOwnersRecord(rules.players.seatCount)) };
    const previousGroups = round.melds[seat] ?? [];
    meldOwners[seat] = [
      ...ownersForSeat(
        round,
        seat,
        previousGroups.length,
        previousGroups.map((group) => group.length),
      ),
      ...action.groups.map((group) => group.map(() => seat)),
    ];

    const anchor = round.discardContractKey;
    const anchorSatisfied =
      !anchor || action.groups.some((group) => group.includes(anchor));

    const laid = {
      ...state,
      round: {
        ...round,
        hands,
        melds,
        meldMetas,
        meldOwners,
        discardContractKey: anchorSatisfied ? undefined : anchor,
      },
      log: [...state.log, `Seat ${seat} laid ${action.groups.length} meld group(s).`],
    };
    return finishIfHandEmpty(laid, hands, round.discard, seat) ?? laid;
  }

  if (action.type === "LAY_OFF") {
    const cardKeys = action.cardKeys;
    if (cardKeys.length === 0) return illegal("lay off needs at least one card");
    if (new Set(cardKeys).size !== cardKeys.length) return illegal("duplicate lay-off cards");
    if (!ensureSeat(hand, cardKeys)) return illegal("cards must come from hand");

    const found =
      action.targetSeat !== undefined && action.meldIndex !== undefined
        ? (() => {
            const group = round.melds[action.targetSeat!]?.[action.meldIndex!];
            if (!group) return null;
            const meta = canLayOffOnMeld(group, cardKeys, rules);
            return meta
              ? { targetSeat: action.targetSeat!, meldIndex: action.meldIndex!, meta }
              : null;
          })()
        : findLayOffTarget(round.melds, cardKeys, rules);
    if (!found) return illegal("those cards do not lay off onto a table meld");

    const hands = [...round.hands];
    const nextHand = [...hand];
    for (const key of cardKeys) {
      const ix = nextHand.indexOf(key);
      if (ix !== -1) nextHand.splice(ix, 1);
    }
    hands[seat] = nextHand;

    const targetSeat = found.targetSeat;
    const meldIndex = found.meldIndex;
    const melds = { ...round.melds };
    const targetGroups = [...(melds[targetSeat] ?? [])];
    targetGroups[meldIndex] = [...(targetGroups[meldIndex] ?? []), ...cardKeys];
    melds[targetSeat] = targetGroups;

    const meldMetas = { ...round.meldMetas };
    const targetMetas = [...(meldMetas[targetSeat] ?? [])];
    targetMetas[meldIndex] = found.meta;
    meldMetas[targetSeat] = targetMetas;

    const meldOwners = { ...(round.meldOwners ?? emptyOwnersRecord(rules.players.seatCount)) };
    const targetOwnerRows = ownersForSeat(
      round,
      targetSeat,
      (round.melds[targetSeat] ?? []).length,
      (round.melds[targetSeat] ?? []).map((group) => group.length),
    );
    targetOwnerRows[meldIndex] = [...(targetOwnerRows[meldIndex] ?? []), ...cardKeys.map(() => seat)];
    meldOwners[targetSeat] = targetOwnerRows;

    const anchor = round.discardContractKey;
    const anchorSatisfied = !anchor || cardKeys.includes(anchor);

    const laid = {
      ...state,
      round: {
        ...round,
        hands,
        melds,
        meldMetas,
        meldOwners,
        discardContractKey: anchorSatisfied ? undefined : anchor,
      },
      log: [...state.log, `Seat ${seat} laid off ${cardKeys.join(",")}.`],
    };
    return finishIfHandEmpty(laid, hands, round.discard, seat) ?? laid;
  }

  if (action.type === "DISCARD") {
    const cardKey = action.cardKey;
    if (!hand.includes(cardKey)) return illegal("discard must be from hand");

    const contract = round.discardContractKey;
    if (contract && hand.includes(contract)) {
      const undo = round.discardPickupUndo;
      if (!undo) return illegal("must play deepest discard pickup");
      return {
        ...state,
        round: {
          ...round,
          hands: cloneHands(undo.hands),
          discard: [...undo.discard],
          melds: cloneMelds(undo.melds),
          meldMetas: cloneMetas(undo.meldMetas),
          meldOwners: cloneOwners(undo.meldOwners),
          phase: "draw",
          pendingDraw: undefined,
          drewFromStock: undefined,
          discardContractKey: undefined,
          discardPickupUndo: undefined,
        },
        log: [
          ...state.log,
          `Illegal move (${seat}): must play deepest discard pickup; cards were put back`,
        ],
      };
    }

    if (!rules.turn.allowDiscardImmediatelyAfterPickup && round.pendingDraw === cardKey) {
      return illegal("discarding pickup not allowed by house rules");
    }

    const hands = [...round.hands];
    const idx = hands[seat].indexOf(cardKey);
    const nextHand = [...hands[seat]];
    nextHand.splice(idx, 1);
    hands[seat] = nextHand;

    const discard = [...round.discard, cardKey];
    const nextPlayer = (seat + 1) % rules.players.seatCount;

    let log = [...state.log, `Seat ${seat} discarded ${cardKey}.`];

    if (nextHand.length === 0) {
      return completeRound(
        { ...state, round: { ...round, hands, discard }, log },
        [`Seat ${seat} went out.`],
      );
    }

    return {
      ...state,
      round: {
        ...round,
        hands,
        discard,
        currentPlayer: nextPlayer,
        phase: "draw",
        pendingDraw: undefined,
        drewFromStock: undefined,
        discardContractKey: undefined,
        discardPickupUndo: undefined,
        openingPlay: false,
      },
      log,
    };
  }

  return illegal("invalid action for play phase");
}

/** True when this hand card can be melded or laid off right now. */
export function cardCanBePlayed(
  hand: string[],
  cardKey: string,
  melds: Record<number, string[][]>,
  rules: RulesConfig,
): boolean {
  return canPlayKey(hand, cardKey, melds, rules);
}

/** Local player convenience: lists stock top (undefined if empty) and discard top. */
export function peekPiles(round: RoundState): { stockTop?: string; discardTop?: string } {
  return {
    stockTop:
      round.stock.length > 0 ? round.stock[round.stock.length - 1] : undefined,
    discardTop:
      round.discard.length > 0 ? round.discard[round.discard.length - 1] : undefined,
  };
}

/** Useful for debugging — validates structural integrity without enforcing turn legality. */
export function describeCard(cardKey: string): string {
  const c = deserializeCard(cardKey);
  return `${c.rank} of ${c.suit}`;
}
