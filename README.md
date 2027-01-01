# Grimoire

**Conclusion (BLUF):** Grimoire is a local-only D&D 2024 companion character sheet built with React, TypeScript, Tailwind CSS, and browser storage. It ships offline with a built-in **1,705-entry** compendium (57 hand-crafted 2024 PHB/DMG/MM entries plus the full CC-BY-4.0 **SRD 5.2** dataset). All character data stays on your device in IndexedDB (with `localStorage` fallback). No backend or login is required.

- **Player guide:** [USER_MANUAL.md](USER_MANUAL.md) (Diátaxis: Tutorial, How-To, Reference, Explanation)
- **Architecture:** [docs/architecture.md](docs/architecture.md) (arc42 + C4 diagrams)
- **Decisions:** [ADR-0001](docs/adr/0001-local-only-persistence.md) · [ADR-0002](docs/adr/0002-ports-and-adapters-engine.md)
- **History:** [CHANGELOG.md](CHANGELOG.md)

## Features

- **Six tabs**: **Sheet**, **Combat**, **Spells**, **Gear**, **Companions**, and **Library** with left sidebar (tablet/desktop) and bottom navigation bar (mobile).
- **Dual themes**: **Dark Codex** (`#130F0D`, `#D6A84E`, `#C94B38`, `#63A8B8`) and **Light Parchment** (`#F6EFE1`, `#8E2B20`, `#8A6217`, `#295F6E`), using Cinzel, Inter, and JetBrains Mono.
- **D&D 2024 rules**: Full multiclassing (multiple classes, mixed Hit Dice pools, non-blocking 13+ prerequisite warnings, automatic 2024 spell slot calculation with half-casters rounded **up**, separate Warlock Pact Magic, per-class spellcasting ability), proficiency scaling (`+2` to `+6`), per-character Heroic Inspiration stacks (1–3 max, Human Long Rest stacking), Exhaustion (`-2` D20 / `-5 ft` Speed per level), five Speed-0 conditions, Short Rest Hit Dice recovery, and 2024 Long Rest (restores HP, **all** Hit Dice across all pools, slots, Short/Long/Daily resources; clears Temp HP, Death Saves, Concentration; lowers Exhaustion by 1).
- **Guided Character Creator & Level-Up Picker**: Step-by-step 2024 PHB wizard (12 classes, 10 species, 16 backgrounds, Standard Array / Point Buy / Roll) and interactive level-up preview for HP, features, and skills.
- **Find Missing Features diff**: Available in **Edit Profile** and **Combat → Features & Traits** to compare a character against the 2024 PHB catalog and active Compendium, then select and add missing features plus matching limited-use resource trackers.
- **Inventory containers & bags**: Nested containers with `normal`, `weightless-contents` (e.g., Bag of Holding), and `stored` weight rules.
- **Companions & creatures**: Full companion mini-sheets with 2024 Ranger Beast scaling, damage/healing, attacks, saves/skills, Long Rest healing, direct spawning from **all** Compendium creatures (including Fight Club `<monster>` imports), and saving custom companions back to the Compendium.
- **Dice engine**: Normal/Advantage/Disadvantage d20 rolls, multi-term expressions (`2d6+3`, `4d6kh3`), crit/fumble detection, exhaustion toggling, Heroic Inspiration rerolls, and 60-roll history.
- **Built-in data & SRD 5.2**: 3 level 5 starter characters (Aldric Thorne, Lyra Vaelen, Torin Ashveil) and **1,705 merged built-in Compendium entries** (`Spells: 340`, `Items: 964`, `Feats: 20`, `Classes: 24` [12 base + 12 subclasses], `Species: 10`, `Backgrounds: 16`, `Monsters: 331`), paginated with Source, Spell Level, CR, and Class/Subclass filters.
- **Roster management**: Create, duplicate, delete individual characters (including the last character), or **Remove All** with confirmation. Empty rosters persist across reloads via `grimoire_roster_cleared`.
- **Import & Export**: Auto-detecting Fight Club 5e XML (`<character>` multi-`<class>`, `<compendium>` including `<monster>`), Game Master 5e XML (including raw base64 portrait decoding and large-file freeze guard), and Character Craft 5.5e JSON (including `classes`, `hitDicePools`, `containers`, and `companionData`).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server on port 3000 (`allowedHosts: true` for proxied previews) |
| `npm run build` | Build production bundle into `dist/` (code-splits `srd2024` JSON) |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Type-check with `tsc --noEmit` |
| `npm test` | Run unit and property-based tests via `tsx --test` |
| `npm run test:e2e` | Run Playwright E2E browser tests (`e2e/grimoire.spec.ts`) |
| `npm run clean` | Remove `dist` and `server.js` |

To refresh the bundled SRD 5.2 dataset from Open5e v2, run `node scripts/build-srd-2024.mjs`.

## Testing & Architecture

The core engine (`src/engine/`) follows Hexagonal Architecture with explicit ports in `src/engine/ports.ts` (`Clock`, `IdGenerator`, `RandomSource`, `XmlParser`, `PersistenceDriver`, `KeyValueStore`). Tests in `tests/` use Node's built-in `node:test` runner (91 tests across 15 suites) plus Playwright E2E (19 journeys):

- **Chicago-style state tests** + Pryce Test Data Builders (`tests/rules.test.ts`, `tests/multiclass.test.ts`, `tests/creation.test.ts`, `tests/companions.test.ts`, `tests/containers.test.ts`, `tests/featureDiff.test.ts`, `tests/srdCompendium.test.ts`, `tests/helpers/builders.ts`)
- **Property-based invariant tests** (`tests/properties.test.ts`)
- **London-style port/adapter tests** (`tests/dice.test.ts`, `tests/storage.test.ts`, `tests/importExport.test.ts`, `tests/characterService.test.ts`)
- **Playwright E2E browser tests** (`e2e/grimoire.spec.ts`, `playwright.config.ts`)

Use `START_PREVIEW=1 npm run test:e2e` when no dev server is already running on port 3000.

## License & Attribution

The source code is licensed under the [MIT License](LICENSE).

The bundled SRD 5.2 dataset (`src/data/srd2024.json`) is excluded from the MIT License and remains licensed under the **Creative Commons Attribution 4.0 International License (CC-BY-4.0)**. It includes material from the **System Reference Document 5.2 (SRD 5.2)** by Wizards of the Coast LLC.
