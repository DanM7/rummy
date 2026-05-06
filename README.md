## Rummy Monorepo · Grandparents Edition

Configurable three-seat Rummy with a pure rules engine, offline AI heuristics, and optional OpenAI-powered personas exposed through a Next.js UI.

### Packages

| Path | Role |
|------|------|
| `packages/card-engine` | Rank/suit modeling, serialization, Fisher–Yates shuffle |
| `packages/rummy-rules` | `RulesConfig`, validation, scoring, immutable reducer |
| `packages/shared-types` | AI personas + snapshots shared across tiers |
| `packages/ai-opponents` | Prompt templates + OpenAI JSON harness |
| `apps/game-ui` | Next.js client + `/api/ai-turn` bridge |

### Workspace commands

```bash
npm install
npm run dev      # launches Next.js via workspace runner
npm run test     # executes Vitest suites per package/app
npm run build    # builds publishable libs + Next bundle
```

### AI wiring

Copy `apps/game-ui/.env.example` to `.env.local` and populate `OPENAI_API_KEY`. Without a key the heuristic fallback keeps gameplay flowing while still emitting persona-colored narration stubs.

### Testing matrix

- `@rummy/card-engine` — deck + shuffle utilities  
- `@rummy/rummy-rules` — melds/scoring/engine smoke tests  
- `@rummy/ai-opponents` — parser + mocked OpenAI surface  
- `game-ui` — component snapshots (`CardSprite`)
