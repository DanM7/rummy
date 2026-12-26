import { useEffect, useRef, type CSSProperties } from "react";
import { u } from "@/lib/kitchen-sprites";
import type { HintColor } from "@/lib/hint-plays";

const SUIT_SYMBOL: Record<string, string> = { C: "♣", D: "♦", H: "♥", S: "♠" };
const RANK_COLOR: Record<string, string> = {
  S: "#161616",
  H: "#9b1b1b",
  D: "#cf2a2a",
  C: "#6e6e6e",
};
const SUIT_SYMBOL_COLOR: Record<string, string> = {
  S: "#161616",
  H: "#9b1b1b",
  D: "#e24e4e",
  C: "#6e6e6e",
};

type Props = {
  cardKey?: string;
  faceDown?: boolean;
  /** Card width in reference-image pixels (height follows a 5:7 ratio). */
  width: number;
  selected?: boolean;
  /** Blue selection ring thickness in reference-image pixels. */
  selectedRing?: number;
  /** Newly added to the hand: solid green outline that later fades. */
  fresh?: boolean;
  freshFading?: boolean;
  /** Draw-ready cue: blue outline fades in and out. */
  readyPulse?: boolean;
  /** Hint cue: thick colored pulse that fades out after five beats. */
  hintColor?: HintColor | null;
  hintPulseKey?: number;
  onClick?: () => void;
  style?: CSSProperties;
};

/** Playing card styled after the kitchen wireframe; sized in stage units. */
export function PlayingCard({
  cardKey = "",
  faceDown = false,
  width,
  selected,
  selectedRing = 4,
  fresh = false,
  freshFading = false,
  readyPulse = false,
  hintColor = null,
  hintPulseKey = 0,
  onClick,
  style,
}: Props) {
  const height = width * 1.4;
  const shell: CSSProperties = {
    width: u(width),
    height: u(height),
    borderRadius: u(width * 0.1),
    borderWidth: u(Math.max(1.5, width * 0.035)),
    boxShadow: selected
      ? `0 0 0 ${u(selectedRing)} #3b82f6, 0 ${u(6)} ${u(10)} rgba(0,0,0,0.45)`
      : `0 ${u(3)} ${u(5)} rgba(0,0,0,0.35)`,
    ...style,
  };

  let body;
  let label;
  if (faceDown) {
    label = "Face-down card";
    body = (
      <span
        aria-hidden
        className="absolute rounded-[inherit] bg-[#b3312c] bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.4)_0_1px,transparent_1px_5px),repeating-linear-gradient(-45deg,rgba(255,255,255,0.4)_0_1px,transparent_1px_5px)]"
        style={{ inset: u(width * 0.08) }}
      />
    );
  } else {
    const suit = cardKey.slice(-1);
    const rank = cardKey.slice(0, -1);
    const symbol = SUIT_SYMBOL[suit] ?? suit;
    label = `Card ${rank}${symbol}`;
    const rankColor = RANK_COLOR[suit] ?? "#161616";
    const symbolColor = SUIT_SYMBOL_COLOR[suit] ?? rankColor;
    const index = (
      <span className="flex flex-col items-center font-extrabold leading-[0.9]">
        <span
          style={{
            color: rankColor,
            fontSize: u(width * 0.3),
            letterSpacing: rank === "10" ? u(-1.5) : undefined,
          }}
        >
          {rank}
        </span>
        <span style={{ color: symbolColor, fontSize: u(width * 0.24) }}>{symbol}</span>
      </span>
    );
    body = (
      <>
        <span className="absolute" style={{ left: u(width * 0.06), top: u(width * 0.06) }}>
          {index}
        </span>
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-center leading-none"
          style={{ color: symbolColor, fontSize: u(width * 0.58), paddingTop: u(width * 0.12) }}
        >
          {symbol}
        </span>
        <span
          className="absolute rotate-180"
          style={{ right: u(width * 0.06), bottom: u(width * 0.06) }}
        >
          {index}
        </span>
      </>
    );
  }

  const hinting = Boolean(hintColor);
  const nodeRef = useRef<HTMLButtonElement | HTMLSpanElement | null>(null);
  useEffect(() => {
    const node = nodeRef.current;
    if (!node || !hinting) return;
    node.style.animation = "none";
    void node.offsetWidth;
    node.style.animation = "";
  }, [hinting, hintColor, hintPulseKey]);

  const className = [
    "relative block shrink-0 select-none border-solid border-[#2b2b2b] bg-white transition-transform duration-150",
    fresh || readyPulse || hinting ? "overflow-visible" : "overflow-hidden",
    hinting ? `hint-pulse hint-pulse-${hintColor}` : "",
    !hinting && fresh ? "playing-card-fresh" : "",
    !hinting && fresh && freshFading ? "playing-card-fresh-fade" : "",
    !hinting && readyPulse ? "draw-ready-pulse" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (onClick) {
    return (
      <button
        ref={(node) => {
          nodeRef.current = node;
        }}
        type="button"
        aria-label={label}
        aria-pressed={selected}
        onClick={onClick}
        className={className}
        style={shell}
      >
        {body}
      </button>
    );
  }
  return (
    <span
      ref={(node) => {
        nodeRef.current = node;
      }}
      role="img"
      aria-label={label}
      className={className}
      style={shell}
    >
      {body}
    </span>
  );
}
