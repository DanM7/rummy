import { create } from "zustand";
import {
  createInitialGame,
  dealNextRound,
  defaultGrandparentsRules,
  mergeRules,
  reduceGame,
  type GameState,
  type PlayerAction,
  type RulesConfig,
} from "@rummy/rummy-rules";
import {
  DialogueAction,
  DialogueAudience,
  DialogueSpeaker,
  GRANDPARENT_PERSONAS,
  exchangeLineFor,
  pickDialogue,
  pickExchange,
  pickPersonaDialogue,
  type AiDecisionPayload,
  type AiPersonaDefinition,
  type AiTurnHistoryEntry,
} from "@rummy/shared-types";
import { buildVisibleSnapshot } from "@/lib/snapshot";
import { applyAiDiscard, applyAiDraw, applyAiTablePlays } from "@/lib/apply-ai-decision";
import {
  isKiddoTurnLine,
  JIM_SEAT,
  newlyLaidMeldPoints,
  pauseForSpeed,
  pickJimGroan,
  SHIRLEY_SEAT,
  type OpponentSpeed,
} from "@/lib/table-talk";
import {
  createMidGameDemo,
  MID_GAME_DIALOGUE,
  MID_GAME_PERSONAS,
} from "@/lib/mid-game-demo";
import { buildRoundReview, type SeatRoundReview } from "@/lib/round-review";

const HUMAN_SEAT = 0;
let tableEpoch = 0;

function bumpTableEpoch() {
  tableEpoch += 1;
}

type GameStore = {
  rules: RulesConfig;
  game: GameState;
  winningScore: number;
  roundReview: {
    open: boolean;
    /** Game is over; wait for REVIEW ROUND before opening the modal. */
    awaitingReview: boolean;
    scores: number[];
    winnerSeat?: number;
    seats: SeatRoundReview[];
  };
  personas: AiPersonaDefinition[];
  history: AiTurnHistoryEntry[];
  dialogue: Record<number, string | undefined>;
  chat: { seat: number; text: string }[];
  lastAiTrace: string;
  aiLoading: boolean;
  opponentSpeed: OpponentSpeed;
  setRulesPatch: (patch: Partial<RulesConfig>) => void;
  setWinningScore: (score: number) => void;
  setOpponentSpeed: (speed: OpponentSpeed) => void;
  reportIllegalMove: (reason: string) => void;
  startGame: () => void;
  /** Load the kitchen wireframe mid-game snapshot for playtesting. */
  loadMidGameDemo: () => void;
  newRound: () => void;
  continueAfterRoundReview: () => void;
  openRoundReview: () => void;
  dispatchHuman: (action: PlayerAction) => void;
  runAiTurn: () => Promise<void>;
  appendHistory: (entry: AiTurnHistoryEntry) => void;
};

const bootRules = defaultGrandparentsRules();

/** Kitchen seats: 1 = Shirley (left sprite), 2 = Jim (right sprite). */
const KITCHEN_PERSONAS = MID_GAME_PERSONAS;

function seatForSpeaker(speaker: DialogueSpeaker): number {
  return speaker === DialogueSpeaker.Shirley ? SHIRLEY_SEAT : JIM_SEAT;
}

function openingChat() {
  const exchange = pickExchange(DialogueAction.Opening);
  if (exchange) {
    return exchange.turns.map((turn) => ({
      seat: seatForSpeaker(turn.speaker),
      text: turn.text,
    }));
  }
  return [
    {
      seat: SHIRLEY_SEAT,
      text: pickDialogue(DialogueSpeaker.Shirley, DialogueAction.Opening, DialogueAudience.ToMe),
    },
    {
      seat: JIM_SEAT,
      text: pickDialogue(DialogueSpeaker.Jim, DialogueAction.Opening, DialogueAudience.ToMe),
    },
  ];
}

/** Lines that describe a player instead of being spoken by them. */
function isNarration(text: string): boolean {
  return /tightens their melds|ponders the discard pile/i.test(text);
}

/** Deterministic RNG so the server render and client hydration deal the same cards. */
function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const useGameStore = create<GameStore>((set, get) => ({
  rules: bootRules,
  game: createInitialGame(bootRules, seededRng(1)),
  winningScore: 300,
  roundReview: {
    open: false,
    awaitingReview: false,
    scores: [0, 0, 0],
    seats: [],
  },
  personas: KITCHEN_PERSONAS,
  history: [],
  dialogue: {},
  chat: openingChat(),
  lastAiTrace: "",
  aiLoading: false,
  opponentSpeed: 1,

  setWinningScore: (score) => {
    const bounded = Math.max(200, Math.min(500, score));
    set({ winningScore: bounded });
  },

  setOpponentSpeed: (speed) => {
    set({ opponentSpeed: speed });
  },

  reportIllegalMove: (reason) => {
    const { game } = get();
    set({
      game: {
        ...game,
        log: [...game.log, `Illegal move: ${reason}`],
      },
    });
  },

  startGame: () => {
    bumpTableEpoch();
    const { rules } = get();
    set({
      game: createInitialGame(rules, Math.random),
      personas: KITCHEN_PERSONAS,
      history: [],
      dialogue: {},
      chat: openingChat(),
      aiLoading: false,
      roundReview: {
        open: false,
        awaitingReview: false,
        scores: [0, 0, 0],
        seats: [],
      },
    });
  },

  loadMidGameDemo: () => {
    bumpTableEpoch();
    const { rules } = get();
    set({
      game: createMidGameDemo(rules, Math.random),
      personas: MID_GAME_PERSONAS,
      history: [],
      dialogue: { ...MID_GAME_DIALOGUE },
      chat: openingChat(),
      aiLoading: false,
      roundReview: {
        open: false,
        awaitingReview: false,
        scores: [35, 42, 58],
        seats: [],
      },
    });
  },

  setRulesPatch: (patch) => {
    bumpTableEpoch();
    const base = mergeRules(get().rules, patch);
    set({
      rules: base,
      game: createInitialGame(base, Math.random),
      history: [],
      dialogue: {},
      chat: openingChat(),
      aiLoading: false,
      roundReview: {
        open: false,
        awaitingReview: false,
        scores: [0, 0, 0],
        seats: [],
      },
    });
  },

  newRound: () => {
    bumpTableEpoch();
    const { rules } = get();
    set({
      game: createInitialGame(rules, Math.random),
      history: [],
      dialogue: {},
      chat: openingChat(),
      aiLoading: false,
      roundReview: {
        open: false,
        awaitingReview: false,
        scores: [0, 0, 0],
        seats: [],
      },
    });
  },

  continueAfterRoundReview: () => {
    bumpTableEpoch();
    const { game, roundReview } = get();
    if (roundReview.winnerSeat !== undefined) {
      set({
        roundReview: {
          ...roundReview,
          open: false,
        },
      });
      return;
    }
    const nextGame = game.roundComplete ? dealNextRound(game, Math.random) : game;
    set({
      game: nextGame,
      history: [],
      dialogue: {},
      roundReview: {
        ...roundReview,
        open: false,
        awaitingReview: false,
      },
    });
    if (nextGame.round.currentPlayer !== HUMAN_SEAT) void get().runAiTurn();
  },

  openRoundReview: () =>
    set((state) => ({
      roundReview: {
        ...state.roundReview,
        open: true,
        awaitingReview: false,
      },
    })),

  appendHistory: (entry) =>
    set((state) => ({ history: [...state.history, entry].slice(-12) })),

  dispatchHuman: (action) => {
    const { game } = get();
    if (get().aiLoading) return;
    if (get().roundReview.open || get().roundReview.awaitingReview) return;
    if (game.roundComplete) return;
    if (game.round.currentPlayer !== HUMAN_SEAT) return;
    const next = reduceGame(game, action);
    if (next.log.at(-1)?.startsWith("Illegal move")) {
      set({ game: next });
      return;
    }
    const roundEnded = Boolean(next.roundComplete);
    set({
      game: next,
      roundReview: roundEnded ? finishRoundReview(next, get().winningScore) : get().roundReview,
    });
    get().appendHistory({
      seat: HUMAN_SEAT,
      summary: summarizeAction(action),
    });
    if (roundEnded) {
      announceGameWinner(get, set);
      return;
    }
    void get().runAiTurn();
  },

  runAiTurn: async () => {
    if (get().aiLoading) return;
    if (get().roundReview.open || get().roundReview.awaitingReview) return;
    if (get().game.roundComplete) return;
    if (get().game.round.currentPlayer === HUMAN_SEAT) return;

    const epoch = tableEpoch;
    const stillLive = () =>
      tableEpoch === epoch &&
      !get().roundReview.open &&
      !get().roundReview.awaitingReview &&
      !get().game.roundComplete;

    set({ aiLoading: true });
    try {
      let iterations = 0;
      while (get().game.round.currentPlayer !== HUMAN_SEAT && iterations < 48) {
        iterations += 1;
        if (!stillLive()) break;
        const live = get().game;
        const seat = live.round.currentPlayer;
        const persona = get().personas[seat - 1] ?? GRANDPARENT_PERSONAS[0];
        const snapshot = buildVisibleSnapshot(live, seat);
        const phaseContext = live.round.phase === "draw" ? "draw" : "play";

        const decisionPromise = fetch("/api/ai-turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            persona,
            rules: live.rules,
            snapshot,
            history: get().history,
            phaseContext,
          }),
        });
        await pauseForSpeed(get().opponentSpeed, 2200, 3400);
        if (!stillLive()) break;

        const res = await decisionPromise;
        if (!stillLive()) break;

        if (!res.ok) {
          const text = await res.text();
          set({ lastAiTrace: `AI route error ${res.status}: ${text}` });
          break;
        }

        const json = (await res.json()) as { decision: AiDecisionPayload };
        const decision = json.decision;
        const rawSpoken = decision.dialogue?.trim();
        const spoken = rawSpoken && !isKiddoTurnLine(rawSpoken) ? rawSpoken : undefined;
        const speak = Boolean(spoken && !isNarration(spoken));
        set({ lastAiTrace: JSON.stringify(decision, null, 2) });

        const beforeKey = `${seat}:${live.round.phase}:${live.round.hands[seat].join(",")}`;

        if (decision.phaseContext === "draw") {
          if (speak && spoken) {
            pushSeatChat(get, set, seat, spoken);
            await pauseForSpeed(get().opponentSpeed, 700, 1100);
            if (!stillLive()) break;
          }
          const applied = applyAiDraw(get().game, decision);
          set({ game: applied });
          get().appendHistory({
            seat,
            summary: summarizeDecision(decision),
          });
          await pauseForSpeed(get().opponentSpeed, 900, 1400);
        } else {
          const speakFirst = Math.random() < 0.5;
          if (speakFirst && speak && spoken) {
            pushSeatChat(get, set, seat, spoken);
            await pauseForSpeed(get().opponentSpeed, 1000, 2000);
            if (!stillLive()) break;
          }

          const beforePlay = get().game;
          const afterPlay = applyAiTablePlays(beforePlay, decision);
          const laidPoints = newlyLaidMeldPoints(beforePlay, afterPlay, seat);
          const tableChanged =
            afterPlay.round.melds !== beforePlay.round.melds ||
            afterPlay.round.hands[seat]?.join(",") !== beforePlay.round.hands[seat]?.join(",");
          if (tableChanged) {
            set({ game: afterPlay });
            await pauseForSpeed(get().opponentSpeed, 800, 1300);
            if (tableEpoch !== epoch) break;
          }

          if (!speakFirst && speak && spoken) {
            pushSeatChat(get, set, seat, spoken);
            await pauseForSpeed(get().opponentSpeed, 900, 1400);
            if (tableEpoch !== epoch) break;
          }

          if (seat === SHIRLEY_SEAT && laidPoints >= 30) {
            await pauseForSpeed(get().opponentSpeed, 400, 800);
            if (tableEpoch !== epoch) break;
            pushSeatChat(get, set, JIM_SEAT, pickJimGroan());
            await pauseForSpeed(get().opponentSpeed, 1400, 2000);
            if (tableEpoch !== epoch) break;
          }

          if (afterPlay.roundComplete) {
            set({
              game: afterPlay,
              roundReview: finishRoundReview(afterPlay, get().winningScore),
            });
            get().appendHistory({
              seat,
              summary: summarizeDecision(decision),
            });
            announceGameWinner(get, set);
            break;
          }

          if (!stillLive()) break;

          const applied = applyAiDiscard(get().game, decision, persona);
          const roundEnded = Boolean(applied.roundComplete);
          set({
            game: applied,
            roundReview: roundEnded ? finishRoundReview(applied, get().winningScore) : get().roundReview,
          });
          get().appendHistory({
            seat,
            summary: summarizeDecision(decision),
          });
          if (!roundEnded && (applied.round.hands[seat]?.length ?? 0) === 1) {
            pushSeatChat(
              get,
              set,
              seat,
              pickPersonaDialogue(persona, DialogueAction.OneCard, DialogueAudience.ToAll),
            );
          }
          if (roundEnded) {
            announceGameWinner(get, set);
            break;
          }
          await pauseForSpeed(get().opponentSpeed, 800, 1300);
        }

        const after = get().game;
        const afterKey = `${after.round.currentPlayer}:${after.round.phase}:${after.round.hands[seat]?.join(",")}`;
        if (beforeKey === afterKey) {
          set({
            lastAiTrace: `${get().lastAiTrace}\n(no progress detected — stopping AI chain)`,
          });
          break;
        }
      }

    } finally {
      if (tableEpoch === epoch) set({ aiLoading: false });
    }

    // Shirley can prompt the player after Jim finishes. Jim stays quiet here.
    if (
      tableEpoch === epoch &&
      !get().roundReview.open &&
      !get().roundReview.awaitingReview &&
      !get().game.roundComplete &&
      get().game.round.currentPlayer === HUMAN_SEAT &&
      Math.random() < 0.45
    ) {
      await pauseForSpeed(get().opponentSpeed, 600, 1000);
      if (
        tableEpoch === epoch &&
        get().game.round.currentPlayer === HUMAN_SEAT &&
        !get().game.roundComplete
      ) {
        const yourTurnExchange = pickExchange(DialogueAction.YourTurn);
        pushSeatChat(
          get,
          set,
          SHIRLEY_SEAT,
          exchangeLineFor(yourTurnExchange, DialogueSpeaker.Shirley) ??
            pickDialogue(DialogueSpeaker.Shirley, DialogueAction.YourTurn, DialogueAudience.ToMe),
        );
      }
    }
  },
}));

function finishRoundReview(next: GameState, winningScore: number) {
  const winnerSeat = next.scores.findIndex((score) => score >= winningScore);
  const gameWon = winnerSeat !== -1;
  return {
    open: !gameWon,
    awaitingReview: gameWon,
    scores: [...next.scores],
    winnerSeat: gameWon ? winnerSeat : undefined,
    seats: buildRoundReview(next.round, next.rules, next.rules.players.seatCount),
  };
}

function winLine(persona: AiPersonaDefinition): string {
  return pickPersonaDialogue(persona, DialogueAction.Win, DialogueAudience.ToAll);
}

function pushSeatChat(
  get: () => GameStore,
  set: (partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>)) => void,
  seat: number,
  text: string,
) {
  set({
    dialogue: { ...get().dialogue, [seat]: text },
    chat: [...get().chat, { seat, text }].slice(-40),
  });
}

function announceGameWinner(
  get: () => GameStore,
  set: (partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>)) => void,
) {
  const winnerSeat = get().roundReview.winnerSeat;
  if (winnerSeat === undefined || winnerSeat === HUMAN_SEAT) return;
  const persona = get().personas[winnerSeat - 1];
  if (!persona) return;
  pushSeatChat(get, set, winnerSeat, winLine(persona));
}

function summarizeAction(action: PlayerAction): string {
  switch (action.type) {
    case "DRAW_STOCK":
      return "Drew from stock.";
    case "TAKE_DISCARD":
      return `Took ${action.depth} card(s) from discard.`;
    case "LAY_MELDS":
      return `Laid ${action.groups.length} meld group(s).`;
    case "LAY_OFF":
      return `Laid off ${action.cardKeys.join(", ")}.`;
    case "DISCARD":
      return `Discarded ${action.cardKey}.`;
    default:
      return "Unknown move.";
  }
}

function summarizeDecision(decision: AiDecisionPayload): string {
  if (decision.phaseContext === "draw") {
    return decision.drawChoice === "take_discard" ? "AI took discard." : "AI drew stock.";
  }
  const melds = decision.melds.length;
  return `AI laid ${melds} meld group(s), discarded ${decision.discardCardKey}.`;
}
