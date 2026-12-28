"use client";

import { useEffect, useState } from "react";
import { GameShell } from "@/components/GameShell";
import { PlayerPicker, ScenePicker, TitleScreen } from "@/components/TitleScreen";
import { useGameStore } from "@/store/game-store";
import { loadDialogueCatalog } from "@/lib/dialogue-catalog";

const DEFAULT_PLAYER_NAME = "Danny";

export default function HomePage() {
  const [screen, setScreen] = useState<"home" | "scenes" | "players" | "about" | "rules" | "game">("home");
  const [playerName, setPlayerName] = useState(DEFAULT_PLAYER_NAME);
  const [dialogueReady, setDialogueReady] = useState(false);
  const startGame = useGameStore((s) => s.startGame);
  const leaveTable = useGameStore((s) => s.leaveTable);
  const hasHydrated = useGameStore((s) => s.hasHydrated);
  const markHydrated = useGameStore((s) => s.markHydrated);

  useEffect(() => {
    let cancelled = false;
    const finish = () => {
      if (cancelled) return;
      markHydrated();
      if (useGameStore.getState().tableActive) setScreen("game");
    };
    const unsub = useGameStore.persist.onFinishHydration(finish);
    void Promise.resolve(useGameStore.persist.rehydrate()).then(() => {
      if (useGameStore.persist.hasHydrated()) finish();
    });
    void loadDialogueCatalog().finally(() => {
      if (!cancelled) setDialogueReady(true);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [markHydrated]);

  const startIntoGame = () => {
    startGame();
    setScreen("game");
  };

  if (!hasHydrated || !dialogueReady) {
    return <main className="min-h-screen" />;
  }

  return (
    <main className="min-h-screen">
      {screen === "home" && (
        <TitleScreen onPlay={() => setScreen("scenes")} onRules={() => setScreen("rules")} onAbout={() => setScreen("about")} />
      )}

      {screen === "scenes" && <ScenePicker onPick={() => setScreen("players")} onBack={() => setScreen("home")} />}

      {screen === "players" && (
        <PlayerPicker
          onPick={(name) => {
            setPlayerName(name);
            startIntoGame();
          }}
          onBack={() => setScreen("scenes")}
        />
      )}

      {screen === "rules" && (
        <section className="mx-auto mt-8 max-w-3xl rounded-3xl border border-blue-200 bg-white p-5 sm:p-8">
          <h2 className="text-2xl font-semibold text-blue-900 sm:text-3xl">House Rules</h2>
          <ul className="mt-4 space-y-2 text-sm text-blue-900 sm:text-base">
            <li>Play with Poppa Jim and Grandma Shirley as your table opponents.</li>
            <li>Make valid melds and watch the draw/play phase prompt before each move.</li>
            <li>On a freshly dealt hand, if you already have a meld, you may lay it down before the first draw.</li>
            <li>After the deal, one card is flipped to start the discard pile.</li>
            <li>You may take the top discard only if you can use it in a play.</li>
            <li>If you pick up more than the top card of the discard pile, you must play the deepest card that turn. If you do not, the cards you picked up go back on the pile and anything you played returns to your hand.</li>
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
          <GameShell
            playerName={playerName}
            onLeaveTable={() => {
              leaveTable();
              setScreen("home");
            }}
          />
        </div>
      )}
    </main>
  );
}
