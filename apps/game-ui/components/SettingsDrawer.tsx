"use client";

import { useGameStore } from "@/store/game-store";
import { SceneArtSettings } from "@/components/SceneArtSettings";
import { AiDebugContent } from "@/components/DebugPanel";
import { TurnNarrativesContent } from "@/components/TurnHistory";
import { organizeHandKeys } from "@/lib/sort-hand";

type Props = {
  open: boolean;
  onClose: () => void;
  onLeaveTable?: () => void;
  playerName?: string;
};

export function SettingsDrawer({ open, onClose, onLeaveTable, playerName = "Danny" }: Props) {
  const rules = useGameStore((s) => s.rules);
  const patch = useGameStore((s) => s.setRulesPatch);
  const winningScore = useGameStore((s) => s.winningScore);
  const setWinningScore = useGameStore((s) => s.setWinningScore);
  const opponentSpeed = useGameStore((s) => s.opponentSpeed);
  const setOpponentSpeed = useGameStore((s) => s.setOpponentSpeed);
  const game = useGameStore((s) => s.game);
  const personas = useGameStore((s) => s.personas);
  const hand = organizeHandKeys(game.round.hands[0] ?? []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex justify-start">
      <button
        type="button"
        className="absolute inset-0 bg-blue-950/50 backdrop-blur-[2px]"
        aria-label="Close settings"
        onClick={onClose}
      />
      <aside
        className="relative z-10 flex h-full w-[min(100%,22rem)] flex-col border-r border-blue-200 bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-sheet-title"
      >
        <div className="flex items-center justify-between border-b border-blue-100 px-4 py-3">
          <h2 id="settings-sheet-title" className="text-lg font-semibold text-blue-900">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-blue-200 px-3 py-1.5 text-sm font-semibold text-blue-900 transition hover:bg-blue-50"
          >
            Close
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-800">Score</h3>
            <p className="mt-2 text-sm font-semibold text-blue-900">
              {personas[0]?.displayName ?? "Shirley"} {game.scores[1] ?? 0} · {personas[1]?.displayName ?? "Jim"}{" "}
              {game.scores[2] ?? 0} · {playerName} {game.scores[0] ?? 0}
            </p>
          </section>

          <SceneArtSettings playerName={playerName} />

          <section id="rules-hand">
            <button
              type="button"
              onClick={() => document.getElementById("rules-hand")?.scrollIntoView({ behavior: "smooth" })}
              className="w-full rounded-xl border border-blue-300 px-4 py-2.5 text-sm font-semibold text-blue-900 transition hover:bg-blue-50"
            >
              RULES / HAND
            </button>
            <h3 className="mt-3 text-xs font-semibold uppercase tracking-[0.25em] text-blue-800">Rules / Hand</h3>
            <p className="mt-2 text-sm text-blue-900">Your hand: {hand.length ? hand.join("  ") : "No cards yet."}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-blue-900">
              <li>On a freshly dealt hand, you may lay a meld before the first draw.</li>
              <li>After the deal, one card is flipped to start the discard pile.</li>
              <li>Draw from the stock, or take the top discard if you can use it in a play.</li>
              <li>If you pick up more than the top discard, you must play the deepest card that turn. If you do not, those cards and anything you played go back.</li>
              <li>Melds are runs of three or more, or sets of three or four.</li>
            </ul>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-800">Winning total</h3>
            <p className="mt-1 text-[11px] text-blue-700">First player to reach this score wins the match (default 300).</p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWinningScore(winningScore - 25)}
                disabled={winningScore <= 200}
                className="rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-900 enabled:hover:bg-blue-50 disabled:opacity-30"
                aria-label="Lower winning score"
              >
                −
              </button>
              <span className="min-w-[7ch] flex-1 text-center font-mono text-lg font-semibold text-red-600">
                {winningScore}
              </span>
              <button
                type="button"
                onClick={() => setWinningScore(winningScore + 25)}
                disabled={winningScore >= 500}
                className="rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-900 enabled:hover:bg-blue-50 disabled:opacity-30"
                aria-label="Raise winning score"
              >
                +
              </button>
              <span className="text-sm text-blue-800">pts</span>
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-800">Opponent Speed</h3>
            <p className="mt-1 text-[11px] text-blue-700">
              2x is the default table pace. 3x lets Shirley and Jim move immediately.
            </p>
            <div className="mt-3 flex gap-2">
              {([1, 2, 3] as const).map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => setOpponentSpeed(speed)}
                  className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                    opponentSpeed === speed
                      ? "border-blue-600 bg-blue-100 text-blue-950"
                      : "border-blue-300 text-blue-900 hover:bg-blue-50"
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-800">Players</h3>
            <p className="mt-1 text-[11px] text-blue-700">Three or four seats at the table (starts a new deal).</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => patch({ players: { ...rules.players, seatCount: 3 } })}
                className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  rules.players.seatCount === 3
                    ? "border-blue-600 bg-blue-100 text-blue-950"
                    : "border-blue-300 text-blue-900 hover:bg-blue-50"
                }`}
              >
                3 players
              </button>
              <button
                type="button"
                onClick={() => patch({ players: { ...rules.players, seatCount: 4 } })}
                className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  rules.players.seatCount === 4
                    ? "border-blue-600 bg-blue-100 text-blue-950"
                    : "border-blue-300 text-blue-900 hover:bg-blue-50"
                }`}
              >
                4 players
              </button>
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-800">House rules</h3>
            <div className="mt-3 grid gap-3 text-sm text-blue-900">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={rules.turn.allowDiscardImmediatelyAfterPickup}
                  onChange={(e) =>
                    patch({
                      turn: {
                        ...rules.turn,
                        allowDiscardImmediatelyAfterPickup: e.target.checked,
                      },
                    })
                  }
                />
                Allow discarding the pickup immediately
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={rules.turn.discardDeepPickupContract}
                  onChange={(e) =>
                    patch({
                      turn: {
                        ...rules.turn,
                        discardDeepPickupContract: e.target.checked,
                      },
                    })
                  }
                />
                Multi-card discard pickup + deepest card must be played that turn
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={rules.scoring.allowNegativeGameTotals}
                  onChange={(e) =>
                    patch({
                      scoring: {
                        ...rules.scoring,
                        allowNegativeGameTotals: e.target.checked,
                      },
                    })
                  }
                />
                Allow negative cumulative scores
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={rules.melds.disallowWraparoundRuns}
                  onChange={(e) =>
                    patch({
                      melds: {
                        ...rules.melds,
                        disallowWraparoundRuns: e.target.checked,
                      },
                    })
                  }
                />
                Disallow wraparound runs (K-A-2)
              </label>
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-800">AI debug</h3>
            <div className="mt-3">
              <AiDebugContent />
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-800">Turn narratives</h3>
            <div className="mt-3">
              <TurnNarrativesContent />
            </div>
          </section>

          {onLeaveTable ? (
            <div className="border-t border-blue-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  onLeaveTable();
                  onClose();
                }}
                className="w-full rounded-xl border border-blue-300 px-4 py-2.5 text-sm font-semibold text-blue-900 transition hover:bg-blue-50"
              >
                Leave table (home)
              </button>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function GearIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
      aria-hidden
    >
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

export function SettingsGearButton({
  onClick,
  tone = "default",
}: {
  onClick: () => void;
  /** `onDark` — for use on the sprite panel (higher contrast on photo/dark bg). */
  tone?: "default" | "onDark";
}) {
  const toneClass =
    tone === "onDark"
      ? "border-white/35 bg-slate-950/70 text-white shadow-lg shadow-black/40 backdrop-blur-sm hover:bg-slate-900/85 hover:border-white/50"
      : "border-blue-200/90 bg-white/95 text-blue-900 shadow-md backdrop-blur-sm hover:bg-white hover:shadow-lg";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-10 w-10 items-center justify-center rounded-full transition ${toneClass}`}
      aria-label="Open settings"
    >
      <GearIcon />
    </button>
  );
}
