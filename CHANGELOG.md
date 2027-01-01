# Changelog

All notable changes to Grimoire are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2027-01-01

### Added
- Built-in offline **SRD 5.2 (2024 rules, CC-BY-4.0)** compendium (`src/data/srd2024.json`, 1,687 entries: 339 Spells, 963 Items with merged weapon/armor weights & GP costs, 331 Monsters with companion stat blocks, 24 Classes/Subclasses, 17 Feats, 9 Species, 4 Backgrounds), lazy-loaded as a separate Vite chunk (~277 KB gzip) and merged read-only in memory with `DEFAULT_COMPENDIUM` (`1,705` unique merged entries). Includes CC-BY-4.0 attribution and `scripts/build-srd-2024.mjs` generator.
- **Library** compendium pagination (60 entries/page with **Show more**) and contextual filters for **Source** (`All Sources`, `SRD 5.2`, `Core 2024`, `Custom / Imported`), **Spell Level** (`Cantrip`–`9`), **Monster CR** (`0–1`, `2–4`, `5–10`, `11+`), and **Base Classes / Subclasses** with subclass tags.
- **Find Missing Features** diff tool (`src/engine/featureDiff.ts`, `src/components/MissingFeaturesModal.tsx`) in both **Edit Profile** and **Combat → Features & Traits** to compare against the 2024 PHB catalog (including base-species fallback and subclass prefix matching) and Library Compendium, select missing traits/feats, and add matching limited-use resource trackers.
- **Companions** tab (`src/components/CompanionsTab.tsx`, `src/engine/companions.ts`) with full mini-sheets, 2024 Ranger Beast scaling, direct spawning of all Compendium creatures (including Fight Club `<monster>` imports), pagination (60/page), and **Save to Compendium**.
- **Guided Character Creator** wizard and interactive **Level-Up Picker** (`src/engine/creation.ts`, `src/data/catalog2024.ts`).
- **Inventory Containers & Bags** (`src/engine/containers.ts`) supporting nested bags and `normal`, `weightless-contents` (Bag of Holding), and `stored` weight rules.
- Per-character **Heroic Inspiration** stacks (1–3 max), Human Long Rest stacking, and **Spend Insp** reroll action on the Roll Result Banner.
- **Remove All** player characters confirmation flow, enabled deletion of the last character, and persistent empty-roster state (`grimoire_roster_cleared`) with **Restore Starter** recovery.
- Game Master 5e XML import support (`<pc>`), raw base64 portrait decoding, and large-file (`> 16 KB`) textarea bypass to prevent UI freezes.
- Optional `onError` callback on `createStorageService` (`src/engine/storage.ts`) and user toast notifications when hydration or SRD chunk loading fails.

### Changed
- Hardened `src/components/Modal.tsx` with a shared `openModalStack` for topmost-only `Escape` handling, `Tab` focus trapping, focus restoration on close, and stacked body scroll locking.
- Enlarged mobile touch targets (`>= 32 px`) across **Sheet** (Death Saves), **Combat** (Mastery triggers, resource pips), **Gear** (quantity `+/-`, Equipped/Attune), and **Library** (theme toggle, roster actions, Attach/Details).
- Linked **Casting Ability** `<label>` and `<select>` via `htmlFor`/`id` in `src/components/SpellsTab.tsx`.
- Expanded test suite to **91 unit & property-based tests** (`npm test`) and **19 Playwright E2E journeys** (`npm run test:e2e`).

### Fixed
- Fixed `vite.config.ts` rejecting proxied AI Studio preview `Host` headers with `403 Blocked request` by adding `server.allowedHosts: true as const`.
- Moved `MissingFeaturesModal` outside `CharacterModal`'s `<Modal>` as a sibling and initialized selections only on open transitions so `Escape` closes only the inner dialog and edits are not wiped on re-render.
- Kept read-only SRD 5.2 entries out of IndexedDB and stripped any legacy `srd-*` records during hydration.

### Security
- Tightened `isSafeImageUrl` (`src/engine/rules.ts`) to allow safe raster `data:image/*` URLs (via `SAFE_RASTER_DATA_URL_RE`) for decoded GM5 XML portraits while still blocking non-image/script URI schemes.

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
