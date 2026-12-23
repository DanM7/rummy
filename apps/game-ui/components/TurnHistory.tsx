"use client";

import { useGameStore } from "@/store/game-store";

export function TurnNarrativesContent() {
  const history = useGameStore((s) => s.history);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] text-blue-700">{history.length} recent</span>
      </div>
      <ol className="mt-3 max-h-52 space-y-2 overflow-y-auto text-sm text-blue-900">
        {history.length === 0 ? (
          <li className="text-blue-700">Play a card — summaries appear here.</li>
        ) : (
          history
            .slice()
            .reverse()
            .map((entry, idx) => (
              <li key={`${history.length - idx}-${entry.summary}`} className="rounded-xl bg-blue-50 px-3 py-2">
                <span className="font-semibold text-red-600">Seat {entry.seat}</span> · {entry.summary}
              </li>
            ))
        )}
      </ol>
    </div>
  );
}
