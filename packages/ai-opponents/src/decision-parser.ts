import type { AiDecisionPayload } from "@rummy/shared-types";

export function parseAiDecision(raw: unknown): AiDecisionPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const dialogue =
    typeof obj.dialogue === "string" ? obj.dialogue : undefined;

  if (obj.phaseContext === "draw") {
    if (obj.drawChoice !== "draw_stock" && obj.drawChoice !== "take_discard") return null;
    let discardTakeDepth: number | undefined;
    if (obj.discardTakeDepth !== undefined) {
      if (typeof obj.discardTakeDepth !== "number" || !Number.isFinite(obj.discardTakeDepth)) return null;
      discardTakeDepth = Math.max(1, Math.floor(obj.discardTakeDepth));
    }
    return {
      phaseContext: "draw",
      drawChoice: obj.drawChoice,
      ...(discardTakeDepth !== undefined ? { discardTakeDepth } : {}),
      dialogue,
    };
  }

  if (obj.phaseContext === "play") {
    if (!Array.isArray(obj.melds)) return null;
    const melds = obj.melds.map((group) => {
      if (!Array.isArray(group)) return null;
      return group.filter((k): k is string => typeof k === "string");
    });
    if (melds.some((g) => g === null)) return null;
    if (typeof obj.discardCardKey !== "string") return null;
    let layOffs: string[][] | undefined;
    if (obj.layOffs !== undefined) {
      if (!Array.isArray(obj.layOffs)) return null;
      const parsed = obj.layOffs.map((group) => {
        if (!Array.isArray(group)) return null;
        return group.filter((k): k is string => typeof k === "string");
      });
      if (parsed.some((g) => g === null)) return null;
      layOffs = parsed as string[][];
    }
    return {
      phaseContext: "play",
      melds: melds as string[][],
      ...(layOffs ? { layOffs } : {}),
      discardCardKey: obj.discardCardKey,
      dialogue,
    };
  }

  return null;
}
