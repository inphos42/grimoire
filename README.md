# Grimoire

**Conclusion (BLUF):** Grimoire is a local-only D&D 2024 companion character sheet built with React, TypeScript, Tailwind CSS, and browser storage. All character data stays on your device in IndexedDB (with `localStorage` fallback). No backend or login is required.

- **Player guide:** [USER_MANUAL.md](USER_MANUAL.md) (Diátaxis: Tutorial, How-To, Reference, Explanation)
- **Architecture:** [docs/architecture.md](docs/architecture.md) (arc42 + C4 diagrams)
- **Decisions:** [ADR-0001](docs/adr/0001-local-only-persistence.md) · [ADR-0002](docs/adr/0002-ports-and-adapters-engine.md)
- **History:** [CHANGELOG.md](CHANGELOG.md)

## Features

- **Five tabs**: Sheet, Combat, Spells, Gear, and Library with left sidebar (tablet/desktop) and bottom navigation bar (mobile).
- **Dual themes**: **Dark Codex** (`#130F0D`, `#D6A84E`, `#C94B38`, `#63A8B8`) and **Light Parchment** (`#F6EFE1`, `#8E2B20`, `#8A6217`, `#295F6E`), using Cinzel, Inter, and JetBrains Mono.
- **D&D 2024 rules**: Full multiclassing (multiple classes, mixed Hit Dice pools, non-blocking 13+ prerequisite warnings, automatic 2024 spell slot calculation with half-casters rounded **up**, separate Warlock Pact Magic, per-class spellcasting ability), proficiency scaling (`+2` to `+6`), Exhaustion (`-2` D20 / `-5 ft` Speed per level), five Speed-0 conditions, Short Rest Hit Dice recovery, and 2024 Long Rest (restores HP, **all** Hit Dice across all pools, slots, Short/Long/Daily resources; clears Temp HP, Death Saves, Concentration; lowers Exhaustion by 1).
- **Dice engine**: Normal/Advantage/Disadvantage d20 rolls, multi-term expressions (`2d6+3`, `4d6kh3`), crit/fumble detection, exhaustion toggling, and 60-roll history.
- **Built-in data**: 3 level 5 starter characters (Aldric Thorne, Lyra Vaelen, Torin Ashveil) and a 28-entry Compendium (Spells 7, Items 5, Feats 4, Classes 3, Species 3, Backgrounds 3, Monsters 3).
- **Import & Export**: Auto-detecting Fight Club 5e XML (`<character>` including multi-`<class>`, `<compendium>`) and Character Craft 5.5e JSON (sheet, `classes`/`hitDicePools`, homebrew compendium) with preview warnings and four sample payloads.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Type-check with `tsc --noEmit` |
| `npm test` | Run unit and property-based tests via `tsx --test` |
| `npm run test:e2e` | Run Playwright E2E browser tests (`e2e/grimoire.spec.ts`) |
| `npm run clean` | Remove `dist` and `server.js` |

## Deploying to GitHub Pages

The `Deploy to GitHub Pages` workflow builds and publishes the app whenever changes are pushed to `main`. To enable it, open **Settings → Pages** in the repository and select **GitHub Actions** as the build and deployment source. After the workflow succeeds, the app is available at <https://inphos42.github.io/grimoire/>.

The app stores character data in each visitor's browser; GitHub Pages does not provide shared accounts or cloud sync.

## Testing & Architecture

The core engine (`src/engine/`) follows Hexagonal Architecture with explicit ports in `src/engine/ports.ts` (`Clock`, `IdGenerator`, `RandomSource`, `XmlParser`, `PersistenceDriver`, `KeyValueStore`). Tests in `tests/` use Node's built-in `node:test` runner with:

- **Chicago-style state tests** + Pryce Test Data Builders (`tests/rules.test.ts`, `tests/multiclass.test.ts`, `tests/helpers/builders.ts`)
- **Property-based invariant tests** (`tests/properties.test.ts`)
- **London-style port/adapter tests** (`tests/dice.test.ts`, `tests/storage.test.ts`, `tests/importExport.test.ts`, `tests/characterService.test.ts`)
- **Playwright E2E browser tests** (`e2e/grimoire.spec.ts`, `playwright.config.ts`)

Use `START_PREVIEW=1 npm run test:e2e` when no dev server is already running on port 3000.
