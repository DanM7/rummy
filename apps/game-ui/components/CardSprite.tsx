const suitSymbols: Record<string, string> = {
  C: "♣",
  D: "♦",
  H: "♥",
  S: "♠",
};

const rankColors: Record<string, string> = {
  C: "text-zinc-500",
  D: "text-red-600",
  H: "text-red-800",
  S: "text-zinc-950",
};

const suitSymbolColors: Record<string, string> = {
  C: "text-zinc-500",
  D: "text-red-500",
  H: "text-red-800",
  S: "text-zinc-950",
};

export type CardSpriteProps = {
  cardKey: string;
  faceDown?: boolean;
  selected?: boolean;
  compact?: boolean;
  /** Non-interactive surface (e.g. meld rows) — avoids nested buttons. */
  asStatic?: boolean;
  onClick?: () => void;
};

export function CardSprite({
  cardKey,
  faceDown = false,
  selected = false,
  compact = false,
  asStatic = false,
  onClick,
}: CardSpriteProps) {
  if (faceDown) {
    const faceDownClass = [
      "rounded-xl border border-blue-800 bg-gradient-to-br from-blue-700 to-blue-900 shadow-lg shadow-blue-900/30 transition duration-300 ease-out",
      compact ? "h-14 w-10 p-2 text-[10px]" : "h-24 w-16 p-3 text-xs",
      selected ? "ring-2 ring-emerald-300" : "",
      !asStatic && onClick ? "cursor-pointer hover:-translate-y-1 active:translate-y-0" : "",
    ].join(" ");

    if (asStatic) {
      return (
        <div role="img" aria-label="Hidden card" className={faceDownClass}>
          <span
            aria-hidden
            className="block h-full w-full rounded-md border border-white/80 bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.25),rgba(255,255,255,0.25)_2px,transparent_2px,transparent_6px),repeating-linear-gradient(-45deg,rgba(255,255,255,0.2),rgba(255,255,255,0.2)_2px,transparent_2px,transparent_6px)]"
          />
        </div>
      );
    }

    return (
      <button
        type="button"
        aria-label="Hidden card"
        onClick={onClick}
        className={[
          faceDownClass,
          onClick ? "cursor-pointer hover:-translate-y-1 active:translate-y-0" : "",
        ].join(" ")}
      >
        <span
          aria-hidden
          className="block h-full w-full rounded-md border border-white/80 bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.25),rgba(255,255,255,0.25)_2px,transparent_2px,transparent_6px),repeating-linear-gradient(-45deg,rgba(255,255,255,0.2),rgba(255,255,255,0.2)_2px,transparent_2px,transparent_6px)]"
        />
      </button>
    );
  }

  const suitLetter = cardKey.slice(-1);
  const rank = cardKey.slice(0, -1);
  const symbol = suitSymbols[suitLetter] ?? suitLetter;
  const rankColor = rankColors[suitLetter] ?? "text-zinc-900";
  const symbolColor = suitSymbolColors[suitLetter] ?? "text-zinc-900";

  const faceUpClass = [
    "rounded-xl border border-white/15 bg-gradient-to-br from-white to-zinc-100 text-zinc-900 transition duration-300 ease-out",
    compact ? "h-14 w-10 px-1 py-2 text-[11px]" : "h-24 w-16 px-2 py-3 text-base",
    selected
      ? "ring-4 ring-emerald-400 shadow-lg shadow-emerald-500/25"
      : "shadow-xl shadow-black/45",
    !asStatic && onClick ? "cursor-pointer hover:-translate-y-1 hover:shadow-emerald-400/40 active:translate-y-0" : "",
  ].join(" ");

  const inner = (
    <div className="flex flex-col items-start gap-1 font-semibold leading-none">
      <span className={rankColor}>{rank}</span>
      <span className={`text-lg ${symbolColor}`}>{symbol}</span>
    </div>
  );

  if (asStatic) {
    return (
      <div role="img" aria-label={`Card ${rank}${symbol}`} className={faceUpClass}>
        {inner}
      </div>
    );
  }

  return (
    <button type="button" aria-label={`Card ${rank}${symbol}`} onClick={onClick} className={faceUpClass}>
      {inner}
    </button>
  );
}
