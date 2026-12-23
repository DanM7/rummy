import type {
  AiDecisionPayload,
  AiPersonaDefinition,
  AiTurnHistoryEntry,
  VisibleGameSnapshot,
} from "@rummy/shared-types";
import type { RulesConfig } from "@rummy/rummy-rules";
import OpenAI from "openai";
import { generateDecisionWithOpenAI } from "./openai-runner.js";
import { enforceSafePlayDecision, heuristicDecision } from "./heuristic.js";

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

  if (!params.apiKey) {
    return enforceSafePlayDecision(heuristicDecision(params), params);
  }

  const client = new OpenAI({ apiKey: params.apiKey });
  const ai = await generateDecisionWithOpenAI({
    client,
    model,
    persona: params.persona,
    rules: params.rules,
    snapshot: params.snapshot,
    history: params.history,
    phaseContext: params.phaseContext,
  });

  return enforceSafePlayDecision(ai ?? heuristicDecision(params), params);
}
