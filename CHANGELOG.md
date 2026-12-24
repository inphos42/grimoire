# Changelog

All notable changes to Grimoire are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-24

### Added
- Full D&D 2024 multiclassing support (`src/engine/multiclass.ts`): multiple class entries with subclasses, levels, hit dice, and optional per-class spellcasting abilities.
- Automatic 2024 PHB multiclass spell slot calculation (full ×1, half `ceil(level/2)` rounded up, third `floor(level/3)` for Eldritch Knight / Arcane Trickster) plus separate Warlock Pact Magic progression table.
- Mixed Hit Dice pooling grouped by die size, per-pool Short Rest spending steppers, and 2024 Long Rest restoration across all pools.
- Non-blocking 2024 PHB multiclass ability score prerequisite warnings in Edit Profile and import previews.
- Per-spell `sourceClass` selector for multiclass Spell Save DC, Spell Attack Bonus, and healing modifier lookup.
- Multi-`<class>` Fight Club 5e XML import/export and Character Craft 5.5e JSON `classes` / `hitDicePools` / `sourceClass` support, with backwards-compatible normalization for stored single-class characters.
- Unit and import/export tests (`tests/multiclass.test.ts`) and an end-to-end multiclass Playwright journey (`e2e/grimoire.spec.ts`).

## [0.1.0] - 2026-12-24

### Added
- Five-tab responsive D&D 2024 character sheet (**Sheet**, **Combat**, **Spells**, **Gear**, **Library**).
- Dual themes (**Dark Codex** and **Light Parchment**) with Cinzel, Inter, and JetBrains Mono fonts.
- D&D 2024 rules engine: proficiency scaling (+2 to +6), Exhaustion penalties (`-2` D20 / `-5 ft` speed per level), five Speed-0 conditions, Short Rest Hit Dice recovery, and 2024 Long Rest full restoration.
- Dice engine supporting Normal/Advantage/Disadvantage d20 rolls, multi-term expressions, keep modifiers (`kh`/`kl`), crit/fumble detection, exhaustion toggling, and 60-roll history.
- Three level 5 starter characters with custom portraits (Aldric Thorne, Lyra Vaelen, Torin Ashveil) and a 28-entry D&D 2024 Compendium across 7 categories.
- Auto-detecting Fight Club 5e XML and Character Craft 5.5e JSON import (with preview and warnings) and export, plus four built-in sample payloads.
- Local IndexedDB persistence (`grimoire_db`) with graceful `localStorage` fallback.
- Hexagonal ports (`src/engine/ports.ts`), automated unit & property-based test suite (`npm test`), Test Data Builders, `arc42` architecture doc, ADRs, `README.md`, and `USER_MANUAL.md`.
- Playwright E2E browser test suite (`npm run test:e2e`, `e2e/grimoire.spec.ts`) covering 7 core desktop and mobile user journeys.

### Security
- Added `isSafeImageUrl` guard in `CharacterAvatar` to reject unsafe URI schemes (`javascript:`, `data:`, protocol-relative `//`) and reset error state when portrait URL changes.
- Verified zero unsafe DOM sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `window.open`, `alert`) in `src/`.
- Verified XML metacharacter escaping on Fight Club 5e XML export via property test.

### Fixed
- Prevented `getExhaustionD20Penalty(0)` from returning `-0`.
- Preserved expended spell slots when raising/lowering max slots in the Spells tab.
