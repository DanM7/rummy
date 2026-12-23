import type { AiPersonaDefinition } from "@rummy/shared-types";

type Props = {
  seat: number;
  persona?: AiPersonaDefinition;
  isActive: boolean;
  faceDownCount: number;
  /** Cumulative score shown on the name card (mock baseline + engine). */
  displayScore: number;
  dialogue?: string;
};

const SEAT_SHELL: Record<number, string> = {
  1: "border-2 border-blue-600 bg-white/95",
  2: "border-2 border-red-600 bg-white/95",
  3: "border-2 border-amber-600 bg-white/95",
};

export function OpponentSeat({
  seat,
  persona,
  isActive,
  faceDownCount,
  displayScore,
  dialogue,
}: Props) {
  const shell = SEAT_SHELL[seat] ?? "border-2 border-slate-300 bg-white/95";
  const name = persona?.displayName ?? `Seat ${seat}`;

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
          {name}: <span className="font-normal text-blue-800">{faceDownCount} cards</span>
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
