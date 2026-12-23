"use client";

import { useGameStore } from "@/store/game-store";

export function AiDebugContent() {
  const trace = useGameStore((s) => s.lastAiTrace);
  const loading = useGameStore((s) => s.aiLoading);
  const gameLog = useGameStore((s) => s.game.log);

  return (
    <div className="text-xs text-blue-900">
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-red-600">
        Status: {loading ? "thinking…" : "idle"}
      </p>
      <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-2xl bg-blue-50 p-3">
        {trace || "No AI decisions recorded yet."}
      </pre>
      <div className="mt-4 space-y-1">
        <p className="text-[11px] uppercase tracking-[0.3em] text-blue-700">Engine log</p>
        <ul className="max-h-36 space-y-1 overflow-auto rounded-2xl bg-blue-50 p-3 text-[11px] text-blue-900">
          {gameLog.slice(-10).map((line, idx) => (
            <li key={`${idx}-${line}`}>{line}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
