# @rummy/rummy-rules

Configurable Rummy rules engine built on `@rummy/card-engine`.

## Concepts

- **`RulesConfig`** — serializable JSON describing scoring, melds, turns, and dealing parameters.
- **`defaultGrandparentsRules()`** — ships the exact defaults requested in the product brief (three seats, Ace dual scoring, discard-after-pick allowed, wraparound runs disabled, etc.).
- **`mergeRules`** — shallow-safe overlay helper for UI-driven toggles.

## Core modules

| Module          | Responsibility                                              |
|-----------------|-------------------------------------------------------------|
| `rules-config`  | Types + defaults + merge utilities                          |
| `meld`          | Validates runs / sets strictly from config thresholds       |
| `scoring`       | Applies configurable meld earning vs deadwood penalties     |
| `engine`        | Immutable reducer powering draws, melds, discards, rounds |

## Scripts

- `npm run build`
- `npm test`
