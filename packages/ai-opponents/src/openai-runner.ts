import type { AiDecisionPayload } from "@rummy/shared-types";
import type { RulesConfig } from "@rummy/rummy-rules";
import type {
  AiPersonaDefinition,
  AiTurnHistoryEntry,
  VisibleGameSnapshot,
} from "@rummy/shared-types";
import type OpenAI from "openai";
import { buildDecisionPrompt } from "./prompt-templates.js";
import { parseAiDecision } from "./decision-parser.js";

export async function generateDecisionWithOpenAI(params: {
  client: OpenAI;
  model: string;
  persona: AiPersonaDefinition;
  rules: RulesConfig;
  snapshot: VisibleGameSnapshot;
  history: AiTurnHistoryEntry[];
  phaseContext: "draw" | "play";
}): Promise<AiDecisionPayload | null> {
  const prompt = buildDecisionPrompt(params);

  const completion = await params.client.chat.completions.create({
    model: params.model,
    messages: [
      {
        role: "system",
        content:
          "You emit concise JSON moves for Rummy bots. Never reveal hidden opponent cards.",
      },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.85,
  });

  const text = completion.choices[0]?.message?.content;
  if (!text) return null;

  try {
    const parsedJson: unknown = JSON.parse(text);
    return parseAiDecision(parsedJson);
  } catch {
    return null;
  }
}
