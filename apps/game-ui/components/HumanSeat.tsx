type Props = {
  displayName: string;
  handCount: number;
  displayScore: number;
  isActive: boolean;
  dialogue?: string;
};

export function HumanSeat({ displayName, handCount, displayScore, isActive, dialogue }: Props) {
  const shell = "border-2 border-emerald-600 bg-white/95";

  return (
    <div
      className={[
        "w-full min-w-0 rounded-lg px-2 py-1.5 transition",
        shell,
        isActive ? "ring-2 ring-amber-400 ring-offset-1 ring-offset-slate-900" : "",
      ].join(" ")}
    >
      <div className="flex min-w-0 items-baseline justify-between gap-2">
        <p className="min-w-0 truncate text-[11px] font-semibold leading-snug text-blue-950">
          {displayName}: <span className="font-normal text-blue-800">{handCount} cards</span>
        </p>
        <span className="shrink-0 text-right font-mono text-[11px] font-semibold tabular-nums text-blue-950">
          {displayScore}
        </span>
      </div>
      {dialogue ? (
        <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-blue-900/85">{dialogue}</p>
      ) : null}
    </div>
  );
}
