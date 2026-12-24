# ADR-0002: Hexagonal Ports & Adapters in the Engine Layer

- **Status:** Accepted
- **Date:** 2026-12-24
- **Door Type:** Two-Way Door (default adapters preserve simple call sites).
- **Quality Goals & Risks Addressed:** Correctness, Maintainability & Testability.

## Context

D&D 2024 rules, dice rolls, XML/JSON imports, and storage originally called `Math.random()`, `Date`, `DOMParser`, `indexedDB`, and `localStorage` directly. That coupled core logic to browser globals and prevented deterministic unit testing in Node.

## Options Considered (Pugh Matrix)

Baseline: Direct browser globals (`0`).

| Criterion | Direct globals | Ports in `src/engine/ports.ts` | Full DI container library |
| --- | :---: | :---: | :---: |
| Deterministic Node tests | 0 | + | + |
| Zero extra runtime dependencies | 0 | 0 | − |
| Simplicity (KISS) | 0 | 0 | − |
| Easy migration to new adapters | 0 | + | + |
| **Total** | **0** | **+2** | **0** |

## Decision

Define minimal port interfaces (`Clock`, `IdGenerator`, `RandomSource`, `XmlParser`, `PersistenceDriver`, `KeyValueStore`) in `src/engine/ports.ts` with default browser adapters. Engine functions accept optional dependency objects so production UI call sites stay concise while tests inject stubs, fakes, or mocks.

## Consequences

- **Positive**: Core engine runs deterministically in Node via `npm test`; no DI framework bloat.
- **Negative**: Slightly wider optional parameter signatures on engine functions.
