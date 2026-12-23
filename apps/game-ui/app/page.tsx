"use client";

import { useState } from "react";
import { GameShell } from "@/components/GameShell";
import { ScenePicker, TitleScreen } from "@/components/TitleScreen";
import { useGameStore } from "@/store/game-store";

const DEFAULT_PLAYER_NAME = "Me";

export default function HomePage() {
  const [screen, setScreen] = useState<"home" | "scenes" | "about" | "rules" | "game">("home");
  const [playerName] = useState(DEFAULT_PLAYER_NAME);
  const startGame = useGameStore((s) => s.startGame);

  const startIntoGame = () => {
    startGame();
    setScreen("game");
  };

  return (
    <main className="min-h-screen">
      {screen === "home" && (
        <TitleScreen onPlay={() => setScreen("scenes")} onRules={() => setScreen("rules")} onAbout={() => setScreen("about")} />
      )}

      {screen === "scenes" && <ScenePicker onPick={startIntoGame} onBack={() => setScreen("home")} />}

      {screen === "rules" && (
        <section className="mx-auto mt-8 max-w-3xl rounded-3xl border border-blue-200 bg-white p-5 sm:p-8">
          <h2 className="text-2xl font-semibold text-blue-900 sm:text-3xl">House Rules</h2>
          <ul className="mt-4 space-y-2 text-sm text-blue-900 sm:text-base">
            <li>Play with Poppa Jim and Grandma Shirley as your table opponents.</li>
            <li>Make valid melds and watch the draw/play phase prompt before each move.</li>
            <li>Some rounds use a discard pickup contract that must be satisfied before discard.</li>
            <li>Use turn narratives to review the story of each hand as it unfolds.</li>
          </ul>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => setScreen("home")}
              className="rounded-xl border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-900 transition hover:bg-blue-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={startIntoGame}
              className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-400"
            >
              Start Game
            </button>
          </div>
        </section>
      )}

      {screen === "about" && (
        <section className="mx-auto mt-8 max-w-3xl rounded-3xl border border-blue-200 bg-white p-5 sm:p-8">
          <h2 className="text-2xl font-semibold text-blue-900 sm:text-3xl">About</h2>
          <p className="mt-4 max-w-2xl text-sm text-blue-900 sm:text-base">
            This game is a small tribute to nights spent playing cards with Poppa Jim and Grandma
            Shirley, with their personalities represented at the table through AI banter.
          </p>
          <p className="mt-3 text-sm text-blue-800">
            Link to your personal story post:{" "}
            <a href="#" className="text-red-600 underline underline-offset-2 hover:text-red-500">
              add portfolio link later
            </a>
          </p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => setScreen("home")}
              className="rounded-xl border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-900 transition hover:bg-blue-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={startIntoGame}
              className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-400"
            >
              Start Game
            </button>
          </div>
        </section>
      )}

      {screen === "game" && (
        <div className="fixed inset-0 z-20 bg-slate-950">
          <GameShell playerName={playerName} onLeaveTable={() => setScreen("home")} />
        </div>
      )}
    </main>
  );
}
