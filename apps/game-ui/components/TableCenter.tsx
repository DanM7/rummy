import { CardSprite } from "@/components/CardSprite";
import { SAMPLE_DISCARD_KEYS } from "@/lib/table-discard-sample";

type Props = {
  /** Bottom … top order (same as engine `round.discard`). */
  discard: string[];
  canTake: boolean;
  onTakeDiscard: () => void;
  deepDiscard: boolean;
  effectiveTakeDepth: number;
  discardTakeDepth: number;
  onDecreaseTakeDepth: () => void;
  onIncreaseTakeDepth: () => void;
  /** Set how many cards to take from the top (matches highlighted count). */
  onPickDiscardDepth: (depth: number) => void;
};

export function TableCenter({
  discard,
  canTake,
  onTakeDiscard,
  deepDiscard,
  effectiveTakeDepth,
  discardTakeDepth,
  onDecreaseTakeDepth,
  onIncreaseTakeDepth,
  onPickDiscardDepth,
}: Props) {
  const realDepth = discard.length;
  const displayKeys = realDepth > 0 ? discard : [...SAMPLE_DISCARD_KEYS];
  const displayDepth = displayKeys.length;
  /** Horizontal spacing (px); left = bottom of pile, grows right. */
  const stackSpread =
    displayDepth <= 1 ? 0 : Math.max(20, Math.min(32, Math.round(180 / (displayDepth - 1))));
  const firstHighlightedIndex =
    discardTakeDepth > 0 ? Math.max(0, displayDepth - discardTakeDepth) : displayDepth;
  const cwRem = 2.5;
  const chRem = 3.5;
  const stackPadPx = (displayDepth - 1) * stackSpread;

  return (
    <div className="overflow-visible rounded-xl border border-blue-200 bg-white p-2 shadow-inner shadow-blue-100/80">
      <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <div className="min-w-0 flex flex-col items-start gap-0.5">
          <p className="text-left text-[10px] tracking-[0.15em] text-blue-700">
            <span className="font-semibold uppercase">Discard</span>
            {realDepth === 0 ? (
              <span className="font-normal normal-case tracking-normal text-blue-600"> (sample)</span>
            ) : null}
          </p>
          <div
            className="relative shrink-0 self-start overflow-visible"
            style={{
              width: `calc(${cwRem}rem + ${stackPadPx}px)`,
              height: `${chRem}rem`,
            }}
          >
            {displayKeys.map((key, i) => (
              <div
                key={`discard-stack-${i}-${realDepth}`}
                className="absolute bottom-0 left-0 overflow-visible"
                style={{
                  transform: `translateX(${i * stackSpread}px)`,
                  zIndex: i + 1,
                }}
              >
                <CardSprite
                  cardKey={key}
                  compact
                  selected={i >= firstHighlightedIndex}
                  onClick={() => onPickDiscardDepth(displayDepth - i)}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <button
            type="button"
            disabled={!canTake}
            onClick={onTakeDiscard}
            className="rounded-xl border border-blue-300 px-3 py-1.5 text-xs font-semibold text-blue-900 transition enabled:hover:bg-blue-50 disabled:opacity-40"
          >
            {deepDiscard && effectiveTakeDepth > 1 ? `Take ${effectiveTakeDepth}` : "Take"}
          </button>
          {deepDiscard && (realDepth === 0 || (canTake && realDepth > 0)) ? (
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                disabled={discardTakeDepth <= 0}
                onClick={onDecreaseTakeDepth}
                className="rounded border border-blue-300 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-blue-800 disabled:opacity-30"
                aria-label="Fewer discard cards"
              >
                −
              </button>
              <span className="min-w-[1.25ch] text-center font-mono text-[10px] font-semibold text-red-600">
                {discardTakeDepth}
              </span>
              <button
                type="button"
                disabled={discardTakeDepth >= displayDepth}
                onClick={onIncreaseTakeDepth}
                className="rounded border border-blue-300 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-blue-800 disabled:opacity-30"
                aria-label="More discard cards"
              >
                +
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
