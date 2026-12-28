"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { canTakeDiscardDepth, orderMeldKeysForDisplay, type RulesConfig } from "@rummy/rummy-rules";
import { Conversation } from "@/components/Conversation";
import { SceneBackdrop, SceneCharacter } from "@/components/SceneLayers";
import { PlayingCard } from "@/components/PlayingCard";
import {
  ME_GRIPS,
  OPPONENT_GRIPS,
  SOURCE_HEIGHT,
  SOURCE_WIDTH,
  place,
  u,
  type SourceBox,
} from "@/lib/kitchen-sprites";
import { findHintPlays, hintHighlights, type HintColor } from "@/lib/hint-plays";
import { inferPlayAction } from "@/lib/play-selection";
import { meldsOwnedBySeat } from "@/lib/owned-melds";
import { sortHandKeys, type HandSortMode } from "@/lib/sort-hand";
import { speechFadeMs } from "@/lib/table-talk";
import { meldRowWidth, type SeatMeldGrow } from "@/lib/meld-placement";
import {
  ACTION_BTN_HEIGHT,
  DRAW_ROW_GAP,
  HAND_CARD_WIDTH,
  HAND_SELECT_LIFT,
  TABLE_BTN_GAP,
  actionButtonTop,
  computeDrawRowShift,
  layoutPlayerMelds,
  layoutSeatMelds,
  shiftBoxY,
} from "@/lib/table-layout";
import { useGameStore } from "@/store/game-store";

type Props = {
  playerName?: string;
  selected: Set<string>;
  handSortMode: HandSortMode;
  onToggle: (key: string) => void;
  onDrawStock: () => void;
  onTakeDiscard: (depth: number) => void;
  onPlay: () => void;
  onDiscard: () => void;
  onOrganize: () => void;
  onOpenSettings: () => void;
  onReviewRound: () => void;
};

/* Element boxes, in pixels of the 756×1344 reference wireframe. */
/** Opponent / round label: below DRAW/Discard, above the player's melds. */
const TURN_MARK: SourceBox = [150, 728, 606, 772];
const MENU_BTN: SourceBox = [8, 1282, 78, 1338];
/** Nudge DRAW / deck / discard left and VIEW TABLE right to open the table. */
const DRAW_CLUSTER_NUDGE = 16;
const VIEW_TABLE_BTN: SourceBox = [627 + DRAW_CLUSTER_NUDGE, 618, 733 + DRAW_CLUSTER_NUDGE, 676];
const MELDS_SHIRLEY: SourceBox = [146, 430, 356, 616];
const MELDS_JIM: SourceBox = [414, 430, 618, 616];
/** DRAW / discard sit in the middle of the table as one centered cluster. */
/** Same height as the player action buttons so the chrome margins match. */
const DRAW_BTN: SourceBox = [23 - DRAW_CLUSTER_NUDGE, 618, 129 - DRAW_CLUSTER_NUDGE, 676];
const DRAW_PILE: SourceBox = [139 - DRAW_CLUSTER_NUDGE, 606, 201 - DRAW_CLUSTER_NUDGE, 696];
const DISCARD_CARD = 64;
/** Same overlap ratio as table melds, until the fan reaches VIEW TABLE. */
const DISCARD_SPREAD = DISCARD_CARD * 0.82;
const DISCARD_PILE: SourceBox = [215 - DRAW_CLUSTER_NUDGE, 592, VIEW_TABLE_BTN[0] - 6, 724];
const VIEW_TABLE_CARD = 93;
/** Discard-pile picker cards: 50% larger than the table-view size. */
const DISCARD_VIEW_CARD = Math.round(VIEW_TABLE_CARD * 1.5);
/** Default selection ring is 4; discard picker uses 50% thicker. */
const DISCARD_SELECT_RING = 6;
/** Player melds sit under the turn label and may extend past the table, but stay on screen. */
const TABLE_MELDS_BASE: SourceBox = [8, 780, 748, 918];
const HINT_BTN: SourceBox = [656, 1282, 748, 1338];
const ILLEGAL_MOVE: SourceBox = [90, 720, 666, 772];
const HINT_PULSE_MS = 5500;

/** Interactive hand fan — lowered toward Me so a selected card stays below the action buttons. */
const HAND_TOP = 1048;
/** Tiny face-up cards held by Me (source px relative to sprite box). */
const HELD_CARD_WIDTH = 30;
const ACTION_BTN_TOP = actionButtonTop(HAND_TOP);
const PLAY_BTN: SourceBox = [82, ACTION_BTN_TOP, 262, ACTION_BTN_TOP + ACTION_BTN_HEIGHT];
const DISCARD_BTN: SourceBox = [288, ACTION_BTN_TOP, 468, ACTION_BTN_TOP + ACTION_BTN_HEIGHT];
const ORGANIZE_BTN: SourceBox = [494, ACTION_BTN_TOP, 674, ACTION_BTN_TOP + ACTION_BTN_HEIGHT];
const REVIEW_ROUND_BTN: SourceBox = [82, ACTION_BTN_TOP, 674, ACTION_BTN_TOP + ACTION_BTN_HEIGHT];
/** Player melds use the extra table opened by lowering the action buttons. */
const TABLE_MELDS: SourceBox = [
  TABLE_MELDS_BASE[0],
  TABLE_MELDS_BASE[1],
  TABLE_MELDS_BASE[2],
  ACTION_BTN_TOP - TABLE_BTN_GAP,
];

function KitchenButton({
  box,
  onClick,
  disabled,
  children,
  fontSize = 24,
  pulse = false,
  hintColor = null,
  hintPulseKey = 0,
}: {
  box: SourceBox;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  fontSize?: number;
  pulse?: boolean;
  hintColor?: HintColor | null;
  hintPulseKey?: number;
}) {
  const hinting = Boolean(hintColor);
  const nodeRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const node = nodeRef.current;
    if (!node || !hinting) return;
    node.style.animation = "none";
    void node.offsetWidth;
    node.style.animation = "";
  }, [hinting, hintColor, hintPulseKey]);

  return (
    <button
      ref={nodeRef}
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={
        hinting
          ? `kitchen-btn hint-pulse hint-pulse-${hintColor}`
          : pulse
            ? "kitchen-btn draw-ready-pulse"
            : "kitchen-btn"
      }
      style={{ ...place(box), fontSize: u(fontSize), borderRadius: u(10), borderWidth: u(3) }}
    >
      {children}
    </button>
  );
}

function TurnMark({ label, box }: { label: string; box: SourceBox }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 220;
    canvas.height = 36;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.font = '900 22px "Arial Black", Impact, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255, 246, 223, 0.92)";
    ctx.fillText(label, 110, 18);
    setUrl(canvas.toDataURL());
  }, [label]);
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={label}
      draggable={false}
      className="pointer-events-none absolute select-none"
      style={{ ...place(box), imageRendering: "pixelated", opacity: 0.42 }}
    />
  );
}

/** One row of overlapping meld cards, scaled to fit the available width. */
function MeldRow({
  keys,
  rules,
  cardWidth,
  maxWidth,
  style,
}: {
  keys: string[];
  rules: RulesConfig;
  cardWidth: number;
  maxWidth: number;
  style: CSSProperties;
}) {
  const ordered = orderMeldKeysForDisplay(keys, rules);
  const rowWidth = meldRowWidth(ordered, cardWidth, maxWidth);
  const step = ordered.length > 1 ? (rowWidth - cardWidth) / (ordered.length - 1) : 0;
  return (
    <div className="absolute" style={{ ...style, height: u(cardWidth * 1.4), width: u(cardWidth + step * (ordered.length - 1)) }}>
      {ordered.map((key, i) => (
        <PlayingCard
          key={key}
          cardKey={key}
          width={cardWidth}
          style={{ position: "absolute", left: u(i * step), top: 0, zIndex: i + 1 }}
        />
      ))}
    </div>
  );
}

function SeatMelds({
  box,
  melds,
  rules,
  grow,
}: {
  box: SourceBox;
  melds: string[][];
  rules: RulesConfig;
  grow: SeatMeldGrow;
}) {
  const { cardWidth, placed } = layoutSeatMelds(melds, box, grow, SOURCE_WIDTH);
  return (
    <div className="overflow-visible" style={place(box)}>
      {placed.map(({ keys, x: left, y: top, width }) => (
        <MeldRow
          key={keys.join("|")}
          keys={keys}
          rules={rules}
          cardWidth={cardWidth}
          maxWidth={width}
          style={{ left: u(left), top: u(top) }}
        />
      ))}
    </div>
  );
}

/**
 * Player table melds: first group centered on the row closest to the player,
 * then left, then right. A second row is used only when the near row is full.
 * Extra groups shrink the cards so they stay on screen.
 */
function TableMelds({
  melds,
  rules,
  area,
}: {
  melds: string[][];
  rules: RulesConfig;
  area: SourceBox;
}) {
  const { cardWidth, placed } = layoutPlayerMelds(melds, area);
  return (
    <div style={place(area)}>
      {placed.map(({ keys, x: left, y: top, width }) => (
        <MeldRow
          key={keys.join("|")}
          keys={keys}
          rules={rules}
          cardWidth={cardWidth}
          maxWidth={width}
          style={{ left: u(left), top: u(top) }}
        />
      ))}
    </div>
  );
}

function HandFan({
  keys,
  selected,
  interactive,
  freshKeys,
  freshFading,
  hintColors,
  hintPulseKey,
  onToggle,
}: {
  keys: string[];
  selected: Set<string>;
  interactive: boolean;
  freshKeys: Set<string>;
  freshFading: boolean;
  hintColors: Record<string, HintColor>;
  hintPulseKey: number;
  onToggle: (key: string) => void;
}) {
  const n = keys.length;
  const mid = (n - 1) / 2;
  const spread = Math.min(250, 38 * n);
  return (
    <>
      {keys.map((key, i) => {
        const t = mid === 0 ? 0 : (i - mid) / mid;
        const isSelected = selected.has(key);
        const x = SOURCE_WIDTH / 2 - HAND_CARD_WIDTH / 2 + t * spread;
        const y = HAND_TOP + t * t * 64 - (isSelected ? HAND_SELECT_LIFT : 0);
        return (
          <PlayingCard
            key={key}
            cardKey={key}
            width={HAND_CARD_WIDTH}
            selected={isSelected}
            fresh={freshKeys.has(key)}
            freshFading={freshFading}
            hintColor={hintColors[key] ?? null}
            hintPulseKey={hintPulseKey}
            onClick={interactive ? () => onToggle(key) : undefined}
            style={{
              position: "absolute",
              left: u(x),
              top: u(y),
              zIndex: 10 + i,
              transform: `rotate(${t * 16}deg)`,
              transformOrigin: "50% 100%",
            }}
          />
        );
      })}
    </>
  );
}

/**
 * The real hand, in miniature, held in young-me's fists. Drawn just behind his
 * sprite so the fists overlap the card bottoms. One card goes in his right hand
 * (viewer's right); otherwise the hand splits between both fists.
 */
function MeHeldCards({
  keys,
  freshKeys,
  freshFading,
  hintColors,
  hintPulseKey,
}: {
  keys: string[];
  freshKeys: Set<string>;
  freshFading: boolean;
  hintColors: Record<string, HintColor>;
  hintPulseKey: number;
}) {
  if (keys.length === 0) return null;
  const leftCount = keys.length === 1 ? 0 : Math.floor(keys.length / 2);
  const hands = [
    { grip: ME_GRIPS.left, cards: keys.slice(0, leftCount), outward: -1 },
    { grip: ME_GRIPS.right, cards: keys.slice(leftCount), outward: 1 },
  ];
  const height = HELD_CARD_WIDTH * 1.4;
  return (
    <>
      {hands.flatMap(({ grip: [gx, gy, lean], cards, outward }) => {
        const mid = (cards.length - 1) / 2;
        const spread = Math.min(9, 40 / Math.max(1, cards.length));
        return cards.map((key, i) => {
          // Fan outward from the fist; the outermost card sits on top.
          const order = outward === 1 ? i : cards.length - 1 - i;
          return (
            <PlayingCard
              key={`held-${key}`}
              cardKey={key}
              width={HELD_CARD_WIDTH}
              fresh={freshKeys.has(key)}
              freshFading={freshFading}
              hintColor={hintColors[key] ?? null}
              hintPulseKey={hintPulseKey}
              style={{
                position: "absolute",
                left: u(gx - HELD_CARD_WIDTH / 2 + (i - mid) * 3),
                top: u(gy - height),
                zIndex: 30 + order,
                transform: `rotate(${lean + (i - mid) * spread}deg)`,
                transformOrigin: "50% 100%",
                pointerEvents: "none",
              }}
            />
          );
        });
      })}
    </>
  );
}

/** Face-down fan matching how many cards an opponent is actually holding. */
function OpponentHeldCards({
  count,
  grip,
}: {
  count: number;
  grip: readonly [number, number, number];
}) {
  if (count <= 0) return null;
  const [gx, gy, lean] = grip;
  const cardWidth = 28;
  const height = cardWidth * 1.4;
  const mid = (count - 1) / 2;
  const spread = Math.min(5, 24 / Math.max(1, count));
  const step = Math.min(5, 32 / Math.max(1, count - 1) || 5);
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <PlayingCard
          key={`opp-held-${gx}-${i}`}
          faceDown
          width={cardWidth}
          style={{
            position: "absolute",
            left: u(gx - cardWidth / 2 + (i - mid) * step),
            top: u(gy - height + 6),
            zIndex: 18 + i,
            transform: `rotate(${lean + (i - mid) * spread}deg)`,
            transformOrigin: "50% 100%",
            pointerEvents: "none",
          }}
        />
      ))}
    </>
  );
}

function discardFanStep(count: number, cardWidth: number, areaWidth: number): number {
  if (count <= 1) return 0;
  const spreadWidth = cardWidth + (count - 1) * DISCARD_SPREAD;
  if (spreadWidth <= areaWidth) return DISCARD_SPREAD;
  return (areaWidth - cardWidth) / (count - 1);
}

/** Fan the whole discard pile left→right so every card is visible at a glance. */
function DiscardFan({
  discard,
  pile,
  onOpen,
  pulse = false,
  hintColors,
  hintPulseKey,
}: {
  discard: string[];
  pile: SourceBox;
  onOpen: () => void;
  pulse?: boolean;
  hintColors: Record<string, HintColor>;
  hintPulseKey: number;
}) {
  const n = discard.length;
  const cardWidth = DISCARD_CARD;
  const areaWidth = pile[2] - pile[0];
  const step = discardFanStep(n, cardWidth, areaWidth);

  return (
    <button
      type="button"
      onClick={n > 0 ? onOpen : undefined}
      disabled={n === 0}
      style={place(pile)}
      aria-label={n ? `Discard pile, ${n} cards` : "Discard pile empty"}
    >
      {discard.map((key, i) => (
        <PlayingCard
          key={`${key}-${i}`}
          cardKey={key}
          width={cardWidth}
          readyPulse={pulse}
          hintColor={hintColors[key] ?? null}
          hintPulseKey={hintPulseKey}
          style={{
            position: "absolute",
            left: u(i * step),
            top: u((i % 2) * 4),
            zIndex: i + 1,
            pointerEvents: "none",
          }}
        />
      ))}
    </button>
  );
}

function DiscardTakeOverlay({
  discard,
  canTake,
  deepDiscard,
  selectedDepth,
  legalDepths,
  onSelectDepth,
  onTake,
  onClose,
}: {
  discard: string[];
  canTake: boolean;
  deepDiscard: boolean;
  selectedDepth: number;
  legalDepths: Set<number>;
  onSelectDepth: (depth: number) => void;
  onTake: () => void;
  onClose: () => void;
}) {
  const firstSelected = selectedDepth > 0 ? Math.max(0, discard.length - selectedDepth) : discard.length;

  return (
    <div
      role="dialog"
      aria-label="Discard pile"
      className="absolute inset-0 z-50 flex flex-col bg-[#1d130b]/80 text-left"
      style={{ padding: u(30) }}
      onClick={onClose}
    >
      <button
        type="button"
        aria-label="Close discard"
        onClick={onClose}
        className="kitchen-btn absolute"
        style={{
          top: u(16),
          right: u(16),
          width: u(44),
          height: u(44),
          fontSize: u(26),
          borderRadius: u(10),
          borderWidth: u(3),
          zIndex: 2,
        }}
      >
        X
      </button>
      <div
        className="flex h-full w-full flex-col overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="font-bold text-white" style={{ fontSize: u(48), marginBottom: u(8) }}>
          Discard
        </p>
        <div className="flex min-h-0 flex-wrap content-start overflow-y-auto" style={{ gap: u(16) }}>
          {discard.map((key, i) => {
            const depth = discard.length - i;
            const pickable = canTake && legalDepths.has(depth) && (deepDiscard || i === discard.length - 1);
            return (
              <PlayingCard
                key={`${key}-${i}`}
                cardKey={key}
                width={DISCARD_VIEW_CARD}
                selected={i >= firstSelected}
                selectedRing={DISCARD_SELECT_RING}
                onClick={pickable ? () => onSelectDepth(depth) : undefined}
              />
            );
          })}
        </div>
        <button
          type="button"
          className="kitchen-btn"
          disabled={!canTake || selectedDepth < 1 || !legalDepths.has(selectedDepth)}
          onClick={onTake}
          style={{
            marginTop: u(24),
            alignSelf: "flex-start",
            width: u(160),
            height: u(52),
            fontSize: u(24),
            borderRadius: u(10),
            borderWidth: u(3),
          }}
        >
          TAKE
        </button>
      </div>
    </div>
  );
}

function ViewTableOverlay({
  onClose,
  rows,
  rules,
}: {
  onClose: () => void;
  rows: { title: string; melds: string[][] }[];
  rules: RulesConfig;
}) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close table view"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#1d130b]/80 text-left"
      style={{ gap: u(24), padding: u(30) }}
    >
      {rows.map(({ title, melds }) => (
        <div key={title} className="w-full">
          <p className="font-bold text-white" style={{ fontSize: u(24), marginBottom: u(8) }}>
            {title}
          </p>
          <div className="flex flex-wrap" style={{ gap: u(16) }}>
            {melds.length === 0 ? (
              <span className="text-white/70" style={{ fontSize: u(20) }}>
                No melds yet
              </span>
            ) : (
              melds.map((keys) => (
                <span key={keys.join("|")} className="flex" style={{ gap: u(4) }}>
                  {orderMeldKeysForDisplay(keys, rules).map((key) => (
                    <PlayingCard key={key} cardKey={key} width={VIEW_TABLE_CARD} />
                  ))}
                </span>
              ))
            )}
          </div>
        </div>
      ))}
    </button>
  );
}

export function KitchenPlayfield({
  playerName = "Danny",
  selected,
  handSortMode,
  onToggle,
  onDrawStock,
  onTakeDiscard,
  onPlay,
  onDiscard,
  onOrganize,
  onOpenSettings,
  onReviewRound,
}: Props) {
  const game = useGameStore((s) => s.game);
  const personas = useGameStore((s) => s.personas);
  const chat = useGameStore((s) => s.chat);
  const opponentSpeed = useGameStore((s) => s.opponentSpeed);
  const aiLoading = useGameStore((s) => s.aiLoading);
  const roundReview = useGameStore((s) => s.roundReview);
  const [viewTable, setViewTable] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [discardTakeDepth, setDiscardTakeDepth] = useState(1);
  const [freshKeys, setFreshKeys] = useState<Set<string>>(() => new Set());
  const [freshFading, setFreshFading] = useState(false);
  const [illegalBanner, setIllegalBanner] = useState<string | null>(null);
  const [illegalFading, setIllegalFading] = useState(false);
  const [hintHand, setHintHand] = useState<Record<string, HintColor>>({});
  const [hintDiscard, setHintDiscard] = useState<Record<string, HintColor>>({});
  const [hintDraw, setHintDraw] = useState(false);
  const [hintDiscardButton, setHintDiscardButton] = useState(false);
  const [hintPulseKey, setHintPulseKey] = useState(0);
  const prevHandRef = useRef<string[] | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  const round = game.round;
  const rules = game.rules;
  const isHumanTurn = round.currentPlayer === 0;
  const humanHand = round.hands[0] ?? [];
  const hand = sortHandKeys(humanHand, handSortMode);
  const humanHandFingerprint = humanHand.join("\u001f");

  useEffect(() => {
    const current = humanHandFingerprint ? humanHandFingerprint.split("\u001f") : [];
    const prev = prevHandRef.current;
    prevHandRef.current = current;
    if (prev === null || prev.length === 0) return;
    const prevSet = new Set(prev);
    const added = current.filter((key) => !prevSet.has(key));
    if (added.length === 0) return;
    setFreshKeys(new Set(added));
    setFreshFading(false);
    const fadeId = window.setTimeout(() => setFreshFading(true), 1000);
    const clearId = window.setTimeout(() => {
      setFreshKeys(new Set());
      setFreshFading(false);
    }, 5000);
    return () => {
      window.clearTimeout(fadeId);
      window.clearTimeout(clearId);
    };
  }, [humanHandFingerprint]);

  const lastLog = game.log.at(-1) ?? "";
  const illegalLog = lastLog.startsWith("Illegal move") ? lastLog : null;
  useEffect(() => {
    if (!illegalLog) {
      setIllegalBanner(null);
      setIllegalFading(false);
      return;
    }
    setIllegalBanner(
      illegalLog.includes("put back")
        ? "You have to play the deepest card you picked up. Those cards and your plays were put back."
        : illegalLog.includes("deepest")
          ? "You can dig past the top card only if you can meld the deepest one."
          : illegalLog.includes("top discard")
            ? "You can take the top discard only if you can play it."
            : illegalLog.includes("cannot be played")
              ? "Those cards can’t be played."
              : "That move isn’t allowed right now.",
    );
    setIllegalFading(false);
    const fadeId = window.setTimeout(() => setIllegalFading(true), 1000);
    const clearId = window.setTimeout(() => {
      setIllegalBanner(null);
      setIllegalFading(false);
    }, 5000);
    return () => {
      window.clearTimeout(fadeId);
      window.clearTimeout(clearId);
    };
  }, [illegalLog, game.log.length]);

  const shirleyName = personas[0]?.displayName ?? "Shirley";
  const jimName = personas[1]?.displayName ?? "Jim";
  const seatName = (seat: number) => (seat === 0 ? playerName : seat === 1 ? shirleyName : jimName);

  const discard = round.discard;
  const shirleyMelds = meldsOwnedBySeat(round, 1, rules);
  const jimMelds = meldsOwnedBySeat(round, 2, rules);
  const playerMelds = meldsOwnedBySeat(round, 0, rules);
  const opponentBottom = Math.max(
    layoutSeatMelds(shirleyMelds, MELDS_SHIRLEY, "left", SOURCE_WIDTH).bottom,
    layoutSeatMelds(jimMelds, MELDS_JIM, "right", SOURCE_WIDTH).bottom,
  );
  const playerTop = layoutPlayerMelds(playerMelds, TABLE_MELDS).top;
  const drawRowShift = computeDrawRowShift({
    opponentBottom,
    discardTop: DISCARD_PILE[1],
    discardBottom: DISCARD_PILE[3],
    playerTop,
    gap: DRAW_ROW_GAP,
  });
  const viewTableBtn = shiftBoxY(VIEW_TABLE_BTN, drawRowShift);
  const drawBtn = shiftBoxY(DRAW_BTN, drawRowShift);
  const drawPile = shiftBoxY(DRAW_PILE, drawRowShift);
  const discardPile = shiftBoxY(DISCARD_PILE, drawRowShift);
  const turnMark = shiftBoxY(TURN_MARK, drawRowShift);
  const illegalMove = shiftBoxY(ILLEGAL_MOVE, drawRowShift);

  const roundLocked = Boolean(game.roundComplete) || roundReview.open || roundReview.awaitingReview;
  const canDraw = !roundLocked && !aiLoading && isHumanTurn && round.phase === "draw" && round.stock.length > 0;
  const drawPhaseReady = !roundLocked && !aiLoading && isHumanTurn && round.phase === "draw";
  const legalDiscardDepths = new Set<number>();
  if (drawPhaseReady) {
    const maxDepth = rules.turn.discardDeepPickupContract ? discard.length : Math.min(1, discard.length);
    for (let depth = 1; depth <= maxDepth; depth++) {
      if (canTakeDiscardDepth(humanHand, discard, depth, round.melds, rules)) legalDiscardDepths.add(depth);
    }
  }
  const canTake = drawPhaseReady && legalDiscardDepths.size > 0;
  const selectedDiscardDepth = legalDiscardDepths.has(Math.min(discardTakeDepth, Math.max(1, discard.length)))
    ? Math.min(discardTakeDepth, Math.max(1, discard.length))
    : ([...legalDiscardDepths][0] ?? 1);
  const canOpenPlay =
    !roundLocked && !aiLoading && isHumanTurn && round.phase === "draw" && Boolean(round.openingPlay);
  const canTablePlay = (!roundLocked && !aiLoading && isHumanTurn && round.phase === "play") || canOpenPlay;
  const canPlay = canTablePlay && inferPlayAction(Array.from(selected), round.melds, rules) !== null;
  const canDiscard = !roundLocked && !aiLoading && isHumanTurn && round.phase === "play";
  const canHint = !roundLocked && !aiLoading && isHumanTurn && hand.length > 0;
  const showReviewRound = roundReview.awaitingReview && !roundReview.open;
  const tableFingerprint = `${round.phase}|${humanHandFingerprint}|${discard.join(",")}|${JSON.stringify(round.melds)}`;

  useEffect(() => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setHintHand({});
    setHintDiscard({});
    setHintDraw(false);
    setHintDiscardButton(false);
  }, [tableFingerprint]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const showHint = () => {
    const result = findHintPlays({
      hand: humanHand,
      discard,
      melds: round.melds,
      rules,
      phase: round.phase,
    });
    const highlights = hintHighlights(result);
    setHintHand(highlights.hand);
    setHintDiscard(highlights.discard);
    setHintDraw(highlights.draw && canDraw);
    setHintDiscardButton(highlights.discardButton && canDiscard);
    setHintPulseKey((key) => key + 1);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintHand({});
      setHintDiscard({});
      setHintDraw(false);
      setHintDiscardButton(false);
      hintTimerRef.current = null;
    }, HINT_PULSE_MS);
  };

  const winnerName =
    roundReview.winnerSeat === undefined
      ? null
      : roundReview.winnerSeat === 0
        ? playerName
        : seatName(roundReview.winnerSeat);
  const turnLabel = roundLocked
    ? winnerName
      ? `${winnerName.toUpperCase()} WINS`
      : "ROUND OVER"
    : null;

  return (
    <div
      className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden"
      style={{
        background: "radial-gradient(ellipse at 50% 40%, #5a3a22 0%, #2a1810 70%, #1a0f0a 100%)",
      }}
    >
      <div
        className="relative [container-type:size]"
        style={{
          aspectRatio: `${SOURCE_WIDTH} / ${SOURCE_HEIGHT}`,
          height: `min(100dvh, calc(100vw * ${SOURCE_HEIGHT} / ${SOURCE_WIDTH}))`,
        }}
      >
        <div className="absolute inset-0 overflow-hidden" style={{ ["--u" as string]: `calc(100cqw / ${SOURCE_WIDTH})` }}>
          <SceneBackdrop />
          <SceneCharacter who="shirley" name={shirleyName} />
          <SceneCharacter who="jim" name={jimName} />
          <OpponentHeldCards count={round.hands[1]?.length ?? 0} grip={OPPONENT_GRIPS.shirley} />
          <OpponentHeldCards count={round.hands[2]?.length ?? 0} grip={OPPONENT_GRIPS.jim} />

          <Conversation lines={chat} seatName={seatName} fadeMs={speechFadeMs(opponentSpeed)} />

          <KitchenButton box={viewTableBtn} onClick={() => setViewTable(true)} fontSize={18}>
            <span className="leading-none">
              VIEW
              <br />
              TABLE
            </span>
          </KitchenButton>

          <SeatMelds box={MELDS_SHIRLEY} melds={shirleyMelds} rules={rules} grow="left" />
          <SeatMelds box={MELDS_JIM} melds={jimMelds} rules={rules} grow="right" />

          <KitchenButton
            box={drawBtn}
            onClick={onDrawStock}
            disabled={!canDraw}
            pulse={canDraw}
            hintColor={hintDraw ? "orange" : null}
            hintPulseKey={hintPulseKey}
          >
            DRAW
          </KitchenButton>
          <button
            type="button"
            onClick={onDrawStock}
            disabled={!canDraw}
            aria-label={`Draw pile (${round.stock.length} cards)`}
            title={`${round.stock.length} cards left`}
            style={place(drawPile)}
          >
            {[0, 1, 2].map((i) => (
              <PlayingCard key={i} faceDown width={58} style={{ position: "absolute", left: u(i * 2), top: u(-i * 3) }} />
            ))}
          </button>
          <DiscardFan
            discard={discard}
            pile={discardPile}
            pulse={canTake}
            hintColors={hintDiscard}
            hintPulseKey={hintPulseKey}
            onOpen={() => {
              setDiscardTakeDepth(1);
              setDiscardOpen(true);
            }}
          />

          {turnLabel ? <TurnMark label={turnLabel} box={turnMark} /> : null}

          <TableMelds melds={playerMelds} rules={rules} area={TABLE_MELDS} />

          {showReviewRound ? (
            <KitchenButton box={REVIEW_ROUND_BTN} onClick={onReviewRound} fontSize={22}>
              REVIEW ROUND
            </KitchenButton>
          ) : roundLocked ? null : (
            <>
              <KitchenButton box={PLAY_BTN} onClick={onPlay} disabled={!canPlay}>
                PLAY
              </KitchenButton>
              <KitchenButton
                box={DISCARD_BTN}
                onClick={onDiscard}
                disabled={!canDiscard}
                hintColor={hintDiscardButton ? "orange" : null}
                hintPulseKey={hintPulseKey}
              >
                DISCARD
              </KitchenButton>
              <KitchenButton box={ORGANIZE_BTN} onClick={onOrganize} disabled={hand.length === 0}>
                ORGANIZE
              </KitchenButton>
            </>
          )}

          <HandFan
            keys={hand}
            selected={selected}
            interactive={canTablePlay}
            freshKeys={freshKeys}
            freshFading={freshFading}
            hintColors={hintHand}
            hintPulseKey={hintPulseKey}
            onToggle={onToggle}
          />
          <MeHeldCards
            keys={hand}
            freshKeys={freshKeys}
            freshFading={freshFading}
            hintColors={hintHand}
            hintPulseKey={hintPulseKey}
          />
          <SceneCharacter who="me" name={playerName} zIndex={40} />

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Score sheet and settings"
            className="kitchen-btn"
            style={{ ...place(MENU_BTN), fontSize: u(32), borderRadius: u(10), borderWidth: u(3), zIndex: 45 }}
          >
            📝
          </button>

          <KitchenButton box={HINT_BTN} onClick={showHint} disabled={!canHint} fontSize={20}>
            HINT
          </KitchenButton>

          {illegalBanner ? (
            <p
              className={[
                "z-50 rounded-md bg-[#fff6df] px-3 py-2 text-center font-bold text-[#3a2412]",
                illegalFading ? "illegal-banner-fade" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={{ ...place(illegalMove), fontSize: u(18) }}
            >
              {illegalBanner}
            </p>
          ) : null}

          {viewTable ? (
            <ViewTableOverlay
              onClose={() => setViewTable(false)}
              rules={rules}
              rows={[1, 2, 0].map((seat) => ({
                title: seat === 0 ? `${playerName}'s Melds` : `${seatName(seat)}'s Melds`,
                melds: meldsOwnedBySeat(round, seat, rules),
              }))}
            />
          ) : null}

          {discardOpen ? (
            <DiscardTakeOverlay
              discard={discard}
              canTake={canTake}
              deepDiscard={rules.turn.discardDeepPickupContract}
              selectedDepth={selectedDiscardDepth}
              legalDepths={legalDiscardDepths}
              onSelectDepth={setDiscardTakeDepth}
              onTake={() => {
                onTakeDiscard(selectedDiscardDepth);
                setDiscardOpen(false);
              }}
              onClose={() => setDiscardOpen(false)}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
