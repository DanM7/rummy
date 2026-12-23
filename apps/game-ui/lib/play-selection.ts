import { findLayOffTarget, validateMeldGroup, type RulesConfig } from "@rummy/rummy-rules";
import type { PlayerAction } from "@rummy/rummy-rules";

/** PLAY: meld a legal group, or lay off a single card with a valid table spot. */
export function inferPlayAction(
  keys: string[],
  melds: Record<number, string[][]>,
  rules: RulesConfig,
): PlayerAction | null {
  if (keys.length === 0) return null;
  if (validateMeldGroup(keys, rules)) {
    return { type: "LAY_MELDS", groups: [keys] };
  }
  if (keys.length === 1 && findLayOffTarget(melds, keys, rules)) {
    return { type: "LAY_OFF", cardKeys: keys };
  }
  return null;
}
