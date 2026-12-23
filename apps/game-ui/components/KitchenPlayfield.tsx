"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { orderMeldKeysForDisplay, type RulesConfig } from "@rummy/rummy-rules";
import { KitchenSprite } from "@/components/KitchenSprite";
import { PlayingCard } from "@/components/PlayingCard";
import {
  KITCHEN_SPRITE,
  ME_GRIPS,
  SOURCE_HEIGHT,
  SOURCE_WIDTH,
  SPRITE_BOX,
  place,
  u,
  type SourceBox,
} from "@/lib/kitchen-sprites";
import { inferPlayAction } from "@/lib/play-selection";
import { meldsOwnedBySeat } from "@/lib/owned-melds";
import { sortHandKeys, type HandSortMode } from "@/lib/sort-hand";
import { bubbleBackground } from "@/lib/table-talk";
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
/** Shared conversation strip: full playfield width so the scroller sits on the right edge. */
const CHAT_PANEL: SourceBox = [0, 8, 756, 176];
/** Opponent / round label: below DRAW/Discard, above the player's melds. */
const TURN_MARK: SourceBox = [150, 728, 606, 772];
const MENU_BTN: SourceBox = [8, 1282, 78, 1338];
const VIEW_TABLE_BTN: SourceBox = [627, 618, 733, 676];
const MELDS_SHIRLEY: SourceBox = [146, 430, 356, 616];
const MELDS_JIM: SourceBox = [414, 430, 618, 616];
/** DRAW / discard sit in the middle of the table as one centered cluster. */
/** Same height as the player action buttons so the chrome margins match. */
const DRAW_BTN: SourceBox = [23, 618, 129, 676];
const DRAW_PILE: SourceBox = [139, 606, 201, 696];
const DISCARD_CARD = 64;
/** Same overlap ratio as table melds, until the fan reaches VIEW TABLE. */
const DISCARD_SPREAD = DISCARD_CARD * 0.82;
const DISCARD_PILE: SourceBox = [215, 592, VIEW_TABLE_BTN[0] - 6, 724];
const VIEW_TABLE_CARD = 93;
/** Player melds sit under the turn label and may extend past the table, but stay on screen. */
const TABLE_MELDS: SourceBox = [8, 780, 748, 918];
const PLAY_BTN: SourceBox = [82, 930, 262, 988];
const DISCARD_BTN: SourceBox = [288, 930, 468, 988];
const ORGANIZE_BTN: SourceBox = [494, 930, 674, 988];
const REVIEW_ROUND_BTN: SourceBox = [82, 930, 674, 988];
const ILLEGAL_MOVE: SourceBox = [90, 720, 666, 772];

const HAND_CARD_WIDTH = 100;
/** Interactive hand fan — lowered toward Me so a selected card stays below the action buttons. */
const HAND_TOP = 1048;
/** Tiny face-up cards held by Me (source px relative to sprite box). */
const HELD_CARD_WIDTH = 30;
/** ~10% larger than the previous 46 / 48 table-card sizes. */
const SEAT_MELD_CARD = 51;
const TABLE_MELD_CARD = 53;

function KitchenButton({
  box,
  onClick,
  disabled,
  children,
  fontSize = 24,
  pulse = false,
}: {
  box: SourceBox;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  fontSize?: number;
  pulse?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={pulse ? "kitchen-btn draw-ready-pulse" : "kitchen-btn"}
      style={{ ...place(box), fontSize: u(fontSize), borderRadius: u(10), borderWidth: u(3) }}
    >
      {children}
    </button>
  );
}

function Conversation({
  lines,
  seatName,
}: {
  lines: { seat: number; text: string }[];
  seatName: (seat: number) => string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const newest = lines.at(-1)?.text ?? "";
  const [typed, setTyped] = useState(newest);

  useEffect(() => {
    setTyped("");
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setTyped(newest.slice(0, i));
      if (i >= newest.length) window.clearInterval(id);
    }, 28);
    return () => window.clearInterval(id);
  }, [newest]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [lines, typed]);

  return (
    <div
      ref={scroller}
      className="chat-scroll z-20 overflow-y-scroll"
      style={place(CHAT_PANEL)}
      aria-label="Table conversation"
    >
      <div
        className="flex min-h-full flex-col justify-end"
        style={{ gap: u(8), padding: `${u(6)} ${u(22)} ${u(8)} ${u(12)}` }}
      >
        {lines.map((line, i) => {
          const mine = line.seat !== 1;
          const isNewest = i === lines.length - 1;
          const text = isNewest ? typed : line.text;
          const name = seatName(line.seat);
          return (
            <div
              key={`${i}-${line.seat}-${line.text}`}
              className={`chat-rise flex ${mine ? "justify-end" : "justify-start"}`}
            >
              <p
                className="w-fit max-w-[78%] border-solid border-[#222] text-[#141414]"
                style={{
                  background: bubbleBackground(line.seat),
                  borderWidth: u(3),
                  borderRadius: u(18),
                  padding: `${u(6)} ${u(12)}`,
                  fontSize: u(18),
                  lineHeight: 1.15,
                }}
              >
                <span className="font-extrabold">{name}:</span> {text}
                {isNewest && typed.length < newest.length ? <span aria-hidden>|</span> : null}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TurnMark({ label }: { label: string }) {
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
      style={{ ...place(TURN_MARK), imageRendering: "pixelated", opacity: 0.42 }}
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
  const step =
    ordered.length > 1 ? Math.min(cardWidth * 0.82, (maxWidth - cardWidth) / (ordered.length - 1)) : 0;
  return (
    <div className="absolute" style={{ ...style, height: u(cardWidth * 1.4), width: u(cardWidth + step * (ordered.length - 1)) }}>
      {ordered.map((key, i) => (
        <PlayingCard
          key={key}
          cardKey={key}
          width={cardWidth}
          style={{ position: "absolute", left: u(i * step), top: 0 }}
        />
      ))}
    </div>
  );
}

function meldRowWidth(keys: string[], cardWidth: number, maxWidth: number): number {
  if (keys.length <= 1) return cardWidth;
  const step = Math.min(cardWidth * 0.82, (maxWidth - cardWidth) / (keys.length - 1));
  return cardWidth + step * (keys.length - 1);
}

function SeatMelds({ box, melds, rules }: { box: SourceBox; melds: string[][]; rules: RulesConfig }) {
  const cardWidth = SEAT_MELD_CARD;
  const cardHeight = cardWidth * 1.4;
  const areaWidth = box[2] - box[0];
  const areaHeight = box[3] - box[1];
  const rowStep =
    melds.length > 1 ? Math.min(cardHeight + 10, (areaHeight - cardHeight) / (melds.length - 1)) : 0;
  return (
    <div style={place(box)}>
      {melds.map((keys, i) => (
        <MeldRow
          key={keys.join("|")}
          keys={keys}
          rules={rules}
          cardWidth={cardWidth}
          maxWidth={areaWidth}
          style={{ left: u(4), top: u(i * rowStep) }}
        />
      ))}
    </div>
  );
}

function packMeldRows(
  melds: string[][],
  cardWidth: number,
  areaWidth: number,
): { keys: string[]; x: number; y: number; width: number }[][] {
  const cardHeight = cardWidth * 1.4;
  const gap = 14;
  const rows: { keys: string[]; x: number; y: number; width: number }[][] = [[]];
  let x = 0;
  let y = 0;

  for (const keys of melds) {
    const width = meldRowWidth(keys, cardWidth, areaWidth);
    if (x > 0 && x + width > areaWidth) {
      rows.push([]);
      x = 0;
      y += cardHeight + gap;
    }
    rows[rows.length - 1]?.push({ keys, x, y, width });
    x += width + gap;
  }

  return rows.filter((row) => row.length > 0);
}

/**
 * Player table melds: at most two rows. Extra groups shrink the cards so they
 * stay on screen instead of wrapping onto a third row.
 */
function TableMelds({ melds, rules }: { melds: string[][]; rules: RulesConfig }) {
  const areaWidth = TABLE_MELDS[2] - TABLE_MELDS[0];
  let cardWidth = TABLE_MELD_CARD;
  let rows = packMeldRows(melds, cardWidth, areaWidth);
  while (rows.length > 2 && cardWidth > 28) {
    cardWidth -= 2;
    rows = packMeldRows(melds, cardWidth, areaWidth);
  }
  const placed = rows.slice(0, 2).flat();

  return (
    <div style={place(TABLE_MELDS)}>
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
  onToggle,
}: {
  keys: string[];
  selected: Set<string>;
  interactive: boolean;
  freshKeys: Set<string>;
  freshFading: boolean;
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
        const y = HAND_TOP + t * t * 64 - (isSelected ? 34 : 0);
        return (
          <PlayingCard
            key={key}
            cardKey={key}
            width={HAND_CARD_WIDTH}
            selected={isSelected}
            fresh={freshKeys.has(key)}
            freshFading={freshFading}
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
}: {
  keys: string[];
  freshKeys: Set<string>;
  freshFading: boolean;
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

function discardFanStep(count: number, cardWidth: number, areaWidth: number): number {
  if (count <= 1) return 0;
  const spreadWidth = cardWidth + (count - 1) * DISCARD_SPREAD;
  if (spreadWidth <= areaWidth) return DISCARD_SPREAD;
  return (areaWidth - cardWidth) / (count - 1);
}

/** Fan the whole discard pile left→right so every card is visible at a glance. */
function DiscardFan({
  discard,
  onOpen,
  pulse = false,
}: {
  discard: string[];
  onOpen: () => void;
  pulse?: boolean;
}) {
  const n = discard.length;
  const cardWidth = DISCARD_CARD;
  const areaWidth = DISCARD_PILE[2] - DISCARD_PILE[0];
  const step = discardFanStep(n, cardWidth, areaWidth);

  return (
    <button
      type="button"
      onClick={n > 0 ? onOpen : undefined}
      disabled={n === 0}
      className={pulse ? "draw-ready-pulse" : undefined}
      style={place(DISCARD_PILE)}
      aria-label={n ? `Discard pile, ${n} cards` : "Discard pile empty"}
    >
      {discard.map((key, i) => (
        <PlayingCard
          key={`${key}-${i}`}
          cardKey={key}
          width={cardWidth}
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
  onSelectDepth,
  onTake,
  onClose,
}: {
  discard: string[];
  canTake: boolean;
  deepDiscard: boolean;
  selectedDepth: number;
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
        className="flex h-full w-full flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="font-bold text-white" style={{ fontSize: u(48), marginBottom: u(8) }}>
          Discard
        </p>
        <div className="flex min-h-0 flex-1 flex-wrap content-start overflow-y-auto" style={{ gap: u(16) }}>
          {discard.map((key, i) => {
            const depth = discard.length - i;
            const pickable = canTake && (deepDiscard || i === discard.length - 1);
            return (
              <PlayingCard
                key={`${key}-${i}`}
                cardKey={key}
                width={VIEW_TABLE_CARD}
                selected={i >= firstSelected}
                onClick={pickable ? () => onSelectDepth(depth) : undefined}
              />
            );
          })}
        </div>
        <button
          type="button"
          className="kitchen-btn"
          disabled={!canTake || selectedDepth < 1}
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
  playerName = "Me",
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
  const aiLoading = useGameStore((s) => s.aiLoading);
  const roundReview = useGameStore((s) => s.roundReview);
  const [viewTable, setViewTable] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [discardTakeDepth, setDiscardTakeDepth] = useState(1);
  const [freshKeys, setFreshKeys] = useState<Set<string>>(() => new Set());
  const [freshFading, setFreshFading] = useState(false);
  const [illegalBanner, setIllegalBanner] = useState<string | null>(null);
  const [illegalFading, setIllegalFading] = useState(false);
  const prevHandRef = useRef<string[] | null>(null);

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
      illegalLog.includes("deepest")
        ? "You can dig past the top card only if you can meld the deepest one."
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

  const roundLocked = Boolean(game.roundComplete) || roundReview.open || roundReview.awaitingReview;
  const canDraw = !roundLocked && !aiLoading && isHumanTurn && round.phase === "draw" && round.stock.length > 0;
  const canTake = !roundLocked && !aiLoading && isHumanTurn && round.phase === "draw" && discard.length > 0;
  const canPlay =
    !roundLocked &&
    !aiLoading &&
    isHumanTurn &&
    round.phase === "play" &&
    inferPlayAction(Array.from(selected), round.melds, rules) !== null;
  const canDiscard = !roundLocked && !aiLoading && isHumanTurn && round.phase === "play";
  const showReviewRound = roundReview.awaitingReview && !roundReview.open;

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
    : isHumanTurn
      ? null
      : `${seatName(round.currentPlayer).toUpperCase()}'S TURN`;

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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={KITCHEN_SPRITE.plate}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full select-none"
          />

          <KitchenSprite src={KITCHEN_SPRITE.shirley} alt={shirleyName} box={SPRITE_BOX.shirley} />
          <KitchenSprite src={KITCHEN_SPRITE.jim} alt={jimName} box={SPRITE_BOX.jim} />

          <Conversation lines={chat} seatName={seatName} />

          <KitchenButton box={VIEW_TABLE_BTN} onClick={() => setViewTable(true)} fontSize={18}>
            <span className="leading-none">
              VIEW
              <br />
              TABLE
            </span>
          </KitchenButton>

          <SeatMelds box={MELDS_SHIRLEY} melds={meldsOwnedBySeat(round, 1)} rules={rules} />
          <SeatMelds box={MELDS_JIM} melds={meldsOwnedBySeat(round, 2)} rules={rules} />

          <KitchenButton box={DRAW_BTN} onClick={onDrawStock} disabled={!canDraw} pulse={canDraw}>
            DRAW
          </KitchenButton>
          <button
            type="button"
            onClick={onDrawStock}
            disabled={!canDraw}
            aria-label={`Draw pile (${round.stock.length} cards)`}
            title={`${round.stock.length} cards left`}
            style={place(DRAW_PILE)}
          >
            {[0, 1, 2].map((i) => (
              <PlayingCard key={i} faceDown width={58} style={{ position: "absolute", left: u(i * 2), top: u(-i * 3) }} />
            ))}
          </button>
          <DiscardFan
            discard={discard}
            pulse={canTake}
            onOpen={() => {
              setDiscardTakeDepth(1);
              setDiscardOpen(true);
            }}
          />

          {turnLabel ? <TurnMark label={turnLabel} /> : null}

          <TableMelds melds={meldsOwnedBySeat(round, 0)} rules={rules} />

          {showReviewRound ? (
            <KitchenButton box={REVIEW_ROUND_BTN} onClick={onReviewRound} fontSize={22}>
              REVIEW ROUND
            </KitchenButton>
          ) : roundLocked ? null : (
            <>
              <KitchenButton box={PLAY_BTN} onClick={onPlay} disabled={!canPlay}>
                PLAY
              </KitchenButton>
              <KitchenButton box={DISCARD_BTN} onClick={onDiscard} disabled={!canDiscard}>
                DISCARD
              </KitchenButton>
              <KitchenButton box={ORGANIZE_BTN} onClick={onOrganize} disabled={hand.length === 0} fontSize={18}>
                ORGANIZE
              </KitchenButton>
            </>
          )}

          <HandFan
            keys={hand}
            selected={selected}
            interactive={!roundLocked && !aiLoading && isHumanTurn && round.phase === "play"}
            freshKeys={freshKeys}
            freshFading={freshFading}
            onToggle={onToggle}
          />
          <MeHeldCards keys={hand} freshKeys={freshKeys} freshFading={freshFading} />
          <KitchenSprite src={KITCHEN_SPRITE.me} alt={playerName} box={SPRITE_BOX.me} style={{ zIndex: 40 }} />

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Score sheet and settings"
            className="kitchen-btn"
            style={{ ...place(MENU_BTN), fontSize: u(32), borderRadius: u(10), borderWidth: u(3), zIndex: 45 }}
          >
            📝
          </button>

          {illegalBanner ? (
            <p
              className={[
                "z-50 rounded-md bg-[#fff6df] px-3 py-2 text-center font-bold text-[#3a2412]",
                illegalFading ? "illegal-banner-fade" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={{ ...place(ILLEGAL_MOVE), fontSize: u(18) }}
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
                melds: meldsOwnedBySeat(round, seat),
              }))}
            />
          ) : null}

          {discardOpen ? (
            <DiscardTakeOverlay
              discard={discard}
              canTake={canTake}
              deepDiscard={rules.turn.discardDeepPickupContract}
              selectedDepth={Math.min(discardTakeDepth, Math.max(1, discard.length))}
              onSelectDepth={setDiscardTakeDepth}
              onTake={() => {
                onTakeDiscard(Math.min(discardTakeDepth, discard.length));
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
