# @rummy/shared-types

Cross-cutting TypeScript types shared between UI and AI layers:

- `AiPersonaDefinition` — persona schema used by prompts + UI portraits
- `AiDecisionPayload` — discriminated union for draw/play phases
- `GRANDPARENT_PERSONAS` — bundled JSON-friendly persona records (used by UI + prompts)
- `player-dialogue.json` — Shirley and Jim lines, grouped by speaker, action, and audience
- `exchanges` — paired call-and-response lines that must be spoken together
- `DialogueAction` / `DialogueAudience` / `DialogueSpeaker` — enums for looking up those lines
- `VisibleGameSnapshot` — partial game view safe to send models
- `AiTurnHistoryEntry` — lightweight turn summaries for prompts

Domain rules remain in `@rummy/rummy-rules`; generic cards live in `@rummy/card-engine`.
