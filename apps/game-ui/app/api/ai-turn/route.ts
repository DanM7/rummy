import { NextResponse } from "next/server";
import { generateAiDecision } from "@rummy/ai-opponents";
import type { RulesConfig } from "@rummy/rummy-rules";
import type {
  AiPersonaDefinition,
  AiTurnHistoryEntry,
  VisibleGameSnapshot,
} from "@rummy/shared-types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      persona: AiPersonaDefinition;
      rules: RulesConfig;
      snapshot: VisibleGameSnapshot;
      history?: AiTurnHistoryEntry[];
      phaseContext: "draw" | "play";
    };

    const decision = await generateAiDecision({
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL,
      persona: body.persona,
      rules: body.rules,
      snapshot: body.snapshot,
      history: body.history ?? [],
      phaseContext: body.phaseContext,
    });

    return NextResponse.json({ decision });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}
