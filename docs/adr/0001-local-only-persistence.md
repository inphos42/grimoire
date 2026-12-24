# ADR-0001: Local-Only IndexedDB Persistence with localStorage Fallback

- **Status:** Accepted
- **Date:** 2026-12-24
- **Door Type:** Two-Way Door (a cloud sync adapter can later implement `PersistenceDriver`).
- **Quality Goals & Risks Addressed:** Portability & Privacy, Reliability, Browser data-wipe risk.

## Context

Grimoire must run locally without a backend or login while supporting multiple characters, rich compendium imports, and roll history. `localStorage` alone is synchronous and size-limited (~5 MB), while IndexedDB handles larger compendiums cleanly but can be unavailable or fail in restricted contexts.

## Options Considered (Pugh Matrix)

Baseline: `localStorage`-only (`0`).

| Criterion | localStorage-only | IndexedDB + localStorage fallback | Remote backend DB |
| --- | :---: | :---: | :---: |
| Privacy (zero server upload) | 0 | 0 | − |
| Capacity for compendiums | 0 | + | + |
| Resilience in restricted browsers | 0 | + | − |
| Operational simplicity | 0 | 0 | − |
| **Total** | **0** | **+2** | **−2** |

## Decision

Store characters, compendium entries, and the latest 60 roll results in IndexedDB (`grimoire_db`), wrapped behind `PersistenceDriver` in `src/engine/storage.ts`. On any read/write error or missing IndexedDB, fall back automatically to `KeyValueStore` (`localStorage`). Store small boot preferences (theme, active character ID) in `localStorage` to avoid theme flash.

## Consequences

- **Positive**: Zero hosting cost, offline-ready, high capacity, resilient fallback.
- **Negative**: No automatic cross-device sync; users must export JSON/XML for backups.
