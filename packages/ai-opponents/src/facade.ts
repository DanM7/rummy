import type {
  AiDecisionPayload,
  AiPersonaDefinition,
  AiTurnHistoryEntry,
  VisibleGameSnapshot,
} from "@rummy/shared-types";
import type { RulesConfig } from "@rummy/rummy-rules";
import OpenAI from "openai";
import { generateDecisionWithOpenAI } from "./openai-runner.js";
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
  const model = params.model ?? "gpt-4o-mini";

  const decided = !params.apiKey
    ? heuristicDecision(params)
    : ((await generateDecisionWithOpenAI({
        client: new OpenAI({ apiKey: params.apiKey }),
        model,
        persona: params.persona,
        rules: params.rules,
        snapshot: params.snapshot,
        history: params.history,
        phaseContext: params.phaseContext,
      })) ?? heuristicDecision(params));

  if (params.phaseContext === "draw") {
    return enforceDrawDecision(decided, params);
  }
  return enforceSafePlayDecision(decided, params);
}
