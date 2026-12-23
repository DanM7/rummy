# @rummy/ai-opponents

Structured prompts + thin OpenAI Chat Completions wrapper for grandparent personas.

- **`DEFAULT_PERSONAS`** — starter dialogue/play-style prompts.
- **`buildDecisionPrompt`** — emits JSON-schema instructions grounded in `RulesConfig`.
- **`generateAiDecision`** — calls OpenAI when `apiKey` is provided; otherwise falls back to **`heuristicDecision`** for offline demos.

The UI should keep secrets server-side (see `apps/game-ui/app/api/ai-turn/route.ts`).
