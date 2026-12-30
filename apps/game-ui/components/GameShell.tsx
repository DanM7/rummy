"use client";

import { useEffect, useMemo, useState } from "react";
import { useGameStore } from "@/store/game-store";
import { KitchenPlayfield } from "@/components/KitchenPlayfield";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { inferPlayAction } from "@/lib/play-selection";
import { padColumnHeader, padRunningTab, roundScoreHistory, splitMathTotal } from "@/lib/round-review";

type Props = {
  playerName?: string;
  onLeaveTable?: () => void;
};

export function GameShell({ playerName, onLeaveTable }: Props) {
  const game = useGameStore((s) => s.game);
  const winningScore = useGameStore((s) => s.winningScore);
  const roundReview = useGameStore((s) => s.roundReview);
  const personas = useGameStore((s) => s.personas);
  const dispatchHuman = useGameStore((s) => s.dispatchHuman);
  const reportIllegalMove = useGameStore((s) => s.reportIllegalMove);
  const newRound = useGameStore((s) => s.newRound);
  const continueAfterRoundReview = useGameStore((s) => s.continueAfterRoundReview);
  const openRoundReview = useGameStore((s) => s.openRoundReview);
  const resumeCachedTable = useGameStore((s) => s.resumeCachedTable);

  useEffect(() => {
    resumeCachedTable();
    const onVisible = () => {
      if (document.visibilityState === "visible") resumeCachedTable();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [resumeCachedTable]);

  const rules = game.rules;

  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const toggle = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const opponentConfigs = useMemo(
    () =>
      Array.from({ length: Math.max(0, rules.players.seatCount - 1) }, (_, i) => {
        const seat = i + 1;
        return {
          seat,
          persona: personas[seat - 1],
        };
      }),
    [personas, rules.players.seatCount],
  );

  const playSelection = () => {
    const keys = Array.from(selected);
    const action = inferPlayAction(keys, game.round.melds, rules);
    if (!action) {
      reportIllegalMove("those cards cannot be played");
      return;
    }
    dispatchHuman(action);
    setSelected(new Set());
  };

  const discardSelection = () => {
    if (selected.size !== 1) {
      window.alert("Select exactly one card to discard.");
      return;
    }
    const cardKey = Array.from(selected)[0];
    dispatchHuman({ type: "DISCARD", cardKey });
    setSelected(new Set());
  };

  const drawStock = () => dispatchHuman({ type: "DRAW_STOCK" });
  const takeDiscard = (depth: number) => dispatchHuman({ type: "TAKE_DISCARD", depth });

  return (
    <>
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onLeaveTable={onLeaveTable}
        playerName={playerName || "Danny"}
      />

      <KitchenPlayfield
        playerName={playerName || "Danny"}
        selected={selected}
        onToggle={toggle}
        onDrawStock={drawStock}
        onTakeDiscard={takeDiscard}
        onPlay={playSelection}
        onDiscard={discardSelection}
        onOpenSettings={() => setSettingsOpen(true)}
        onReviewRound={openRoundReview}
      />

      {roundReview.open && (
        <section className="fixed inset-0 z-[80] flex items-center justify-center bg-blue-950/50 p-4">
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-5xl overflow-y-auto rounded-3xl border border-blue-200 bg-white p-6 shadow-2xl">
            <p className="text-xs uppercase tracking-[0.3em] text-blue-700">Round Review</p>
            <h2 className="mt-2 text-2xl font-semibold text-blue-900">Scores after this round</h2>
            <div className="mt-4 grid grid-cols-[minmax(0,2fr)_minmax(8.5rem,1fr)] gap-4">
              <div className="grid gap-3 text-sm">
                {[
                  { seat: 0, name: playerName || "Danny" },
                  ...opponentConfigs.map((opp) => ({
                    seat: opp.seat,
                    name: opp.persona?.displayName ?? `Seat ${opp.seat}`,
                  })),
                ].map((row) => {
                  const breakdown = roundReview.seats.find((seat) => seat.seat === row.seat);
                  const math = splitMathTotal(breakdown?.mathLine ?? `0 = ${breakdown?.total ?? 0}`);
                  return (
                    <div key={`review-${row.seat}`} className="rounded-xl bg-blue-50 px-4 py-3 text-blue-900">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">{row.name}</span>
                      </div>
                      <p className="mt-1 font-mono text-[13px] leading-snug">
                        {breakdown?.playsLine ?? "no plays"}
                      </p>
                      <p className="mt-0.5 font-mono text-[13px] leading-snug">
                        {math.expression}
                        <span className="font-bold">{math.total}</span>
                      </p>
                    </div>
                  );
                })}
              </div>
              <aside className="round-review-pad flex min-h-full flex-col justify-start rounded-sm px-3 pb-4 pt-2">
                <div
                  className="round-review-pad-cols"
                  style={{ gridTemplateColumns: `repeat(${1 + opponentConfigs.length}, minmax(0, 1fr))` }}
                >
                  {[
                    { seat: 0, name: playerName || "Danny" },
                    ...opponentConfigs.map((opp) => ({
                      seat: opp.seat,
                      name: opp.persona?.displayName ?? `Seat ${opp.seat}`,
                    })),
                  ].map((row) => {
                    const history = roundScoreHistory(game.log, roundReview.seats, roundReview.scores);
                    const tab = padRunningTab(history.map((round) => round[row.seat] ?? 0));
                    return (
                      <div key={`pad-${row.seat}`} className="round-review-pad-col">
                        <p className="round-review-pad-head">{padColumnHeader(row.name)}</p>
                        {tab.map((line, index) => (
                          <p
                            key={`${row.seat}-${index}`}
                            className={`round-review-pad-num${line.ruled ? " round-review-pad-sum" : ""}`}
                          >
                            {line.text}
                          </p>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </aside>
            </div>
            <p className="mt-4 text-sm text-blue-800">Winning total: {winningScore} points.</p>
            {roundReview.winnerSeat !== undefined ? (
              <p className="mt-2 text-sm font-semibold text-red-600">
                {roundReview.winnerSeat === 0
                  ? `${playerName || "Danny"} finished with the highest total and won the game.`
                  : `${personas[roundReview.winnerSeat - 1]?.displayName ?? `Seat ${roundReview.winnerSeat}`} finished with the highest total and won the game.`}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              {roundReview.winnerSeat === undefined ? (
                <button
                  type="button"
                  onClick={() => continueAfterRoundReview()}
                  className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-400"
                >
                  Next Round
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    continueAfterRoundReview();
                    newRound();
                  }}
                  className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-400"
                >
                  Start New Game
                </button>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
