"use client";

import { SCENE_ART, SCENE_LAYERS, sceneArt, type SceneLayer } from "@/lib/scene-art";
import { useSceneStore } from "@/store/scene-store";

const ARROW =
  "rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-900 enabled:hover:bg-blue-50 disabled:opacity-30";

export function SceneArtSettings({ playerName }: { playerName: string }) {
  const selection = useSceneStore((s) => s.selection);
  const cycle = useSceneStore((s) => s.cycle);
  const tableInBackground = Boolean(sceneArt("background", selection).includesTable);
  const names: Record<SceneLayer, string> = {
    background: "Background",
    table: "Table & chairs",
    shirley: "Shirley",
    jim: "Jim",
    me: playerName,
  };

  return (
    <section>
      <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-800">Scene images</h3>
      <p className="mt-1 text-[11px] text-blue-700">Use the arrows to switch each image. Your game is not affected.</p>
      <ul className="mt-3 space-y-2">
        {SCENE_LAYERS.map((layer) => {
          const options = SCENE_ART[layer];
          const current = sceneArt(layer, selection);
          const single = options.length < 2 || (layer === "table" && tableInBackground);
          return (
            <li key={layer} className="flex items-center gap-2">
              <button
                type="button"
                className={ARROW}
                disabled={single}
                onClick={() => cycle(layer, -1)}
                aria-label={`Previous image: ${names[layer]}`}
              >
                ‹
              </button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={current.src} alt="" className="h-14 w-10 shrink-0 rounded bg-blue-50 object-contain" />
              <div className="min-w-0 flex-1" aria-live="polite">
                <p className="text-sm font-semibold text-blue-900">{names[layer]}</p>
                <p className="text-[11px] text-blue-700">
                  {layer === "table" && tableInBackground
                    ? "Included in this background"
                    : `${current.label} (${options.indexOf(current) + 1} of ${options.length})`}
                </p>
              </div>
              <button
                type="button"
                className={ARROW}
                disabled={single}
                onClick={() => cycle(layer, 1)}
                aria-label={`Next image: ${names[layer]}`}
              >
                ›
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
