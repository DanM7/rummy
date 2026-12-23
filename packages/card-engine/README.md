# @rummy/card-engine

Generic playing-card primitives: models, standard 52-card deck creation, Fisher–Yates shuffle, and sort/compare helpers.

This package deliberately contains **no** Rummy-specific rules; see `@rummy/rummy-rules`.

## API

- `Card`, `Rank`, `Suit` — structural types
- `serializeCard` / `deserializeCard` — stable string keys (`10H`, `AS`, …)
- `createStandardDeck()` — unordered 52-card deck
- `shuffleInPlace`, `shuffleCopy` — Fisher–Yates
- `sortBySuitThenRank`, `compareRanks` — utilities

## Scripts

- `npm run build` — emit `dist/`
- `npm test` — Vitest
