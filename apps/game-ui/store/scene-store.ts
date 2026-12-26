import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cycleSceneArt, type SceneLayer, type SceneSelection } from "@/lib/scene-art";

type SceneStore = {
  selection: SceneSelection;
  cycle: (layer: SceneLayer, step: 1 | -1) => void;
};

/** Saved apart from the game so art choices survive new deals and can't invalidate a save. */
export const useSceneStore = create<SceneStore>()(
  persist(
    (set) => ({
      selection: {},
      cycle: (layer, step) =>
        set(({ selection }) => ({
          selection: { ...selection, [layer]: cycleSceneArt(layer, selection, step) },
        })),
    }),
    { name: "rummy-with-my-grandparents.scene", version: 1 },
  ),
);
