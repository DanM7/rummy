import type {
  AiDecisionPayload,
  AiPersonaDefinition,
  AiTurnHistoryEntry,
  VisibleGameSnapshot,
} from "@rummy/shared-types";
import type { RulesConfig } from "@rummy/rummy-rules";
import { enforceDrawDecision, enforceSafePlayDecision, heuristicDecision } from "./heuristic.js";

export async function generateAiDecision(params: {
  apiKey?: string;
  model?: string;
  persona: AiPersonaDefinition;
  rules: RulesConfig;
  snapshot: VisibleGameSnapshot;
  history: AiTurnHistoryEntry[];
  phaseContext: "draw" | "play";
}): Promise<AiDecisionPayload> {
  void params.apiKey;
  void params.model;

  /** OpenAI turn calls are disabled; opponents use the local heuristic and static dialogue. */
  const decided = heuristicDecision(params);

  if (params.phaseContext === "draw") {
    return enforceDrawDecision(decided, params);
  }
  return enforceSafePlayDecision(decided, params);
}
