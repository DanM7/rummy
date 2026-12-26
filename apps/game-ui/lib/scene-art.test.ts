import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cycleSceneArt, SCENE_ART, SCENE_LAYERS, sceneArt } from "./scene-art";

describe("scene art", () => {
  it("uses the default for unset or unknown ids", () => {
    expect(sceneArt("background", {}).id).toBe("christmas");
    expect(sceneArt("background", { background: "removed" }).id).toBe("christmas");
  });

  it("cycles both ways and wraps", () => {
    const count = SCENE_ART.background.length;
    for (const step of [1, -1] as const) {
      let id = "christmas";
      const seen = new Set<string>();
      for (let i = 0; i < count; i += 1) {
        id = cycleSceneArt("background", { background: id }, step);
        seen.add(id);
      }
      expect(id).toBe("christmas");
      expect(seen.size).toBe(count);
    }
  });

  it("has unique ids and a real file for every image", () => {
    const publicDir = join(__dirname, "../public");
    for (const layer of SCENE_LAYERS) {
      const ids = SCENE_ART[layer].map((option) => option.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const option of SCENE_ART[layer]) {
        expect(existsSync(join(publicDir, option.src.split("?")[0]!)), option.src).toBe(true);
      }
    }
  });
});
