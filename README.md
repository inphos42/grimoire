# Grimoire

Grimoire is a local-only D&D 2024 companion character sheet built with React, TypeScript, Tailwind CSS, and browser storage. It runs entirely in the browser with no backend, login, or external database.

For step-by-step instructions on playing with Grimoire, read the [User Manual](USER_MANUAL.md).

## Key Features

- **Five focused tabs**: Sheet, Combat, Spells, Gear, and Library.
- **Responsive layout**: Left sidebar on tablet and desktop; bottom navigation bar on mobile.
- **Dual themes**: **Dark Codex** (warm umber, antique brass, vermilion, arcane teal) and **Light Parchment** (vellum, wax-seal crimson, gilt, slate).
- **Rules-aware Dice Engine**: Supports Normal, Advantage, and Disadvantage d20 rolls, multi-term expressions (for example, `2d6+3`, `1d8+1d4-2`), keep-highest/lowest modifiers (`4d6kh3`, `2d20kl1`), critical hit and fumble detection, automatic Exhaustion penalties, and Hit Dice recovery rolls.
- **D&D 2024 rules automation**:
  - Proficiency Bonus scales from `+2` (levels 1–4) to `+6` (levels 17–20).
  - Exhaustion (levels 0–6) applies `-2` per level to D20 Tests and `-5 ft` per level to Speed.
  - Five conditions reduce Speed to `0 ft`: Grappled, Paralyzed, Petrified, Restrained, and Unconscious.
  - Short Rest spends Hit Dice (`1dN + CON mod`, minimum 1 HP per die) and recharges Short-rest resources and Pact Magic slots.
  - Long Rest (2024 PHB) restores HP to maximum, restores **all** Hit Dice, refreshes all spell and Pact Magic slots, recharges Short/Long/Daily resources (leaving Manual resources untouched), clears Temporary HP, Death Saves, and Concentration, and lowers Exhaustion by 1.
- **Built-in content**: 3 ready-to-play level 5 starter characters (Aldric Thorne, Lyra Vaelen, Torin Ashveil) and a 28-entry D&D 2024 Compendium covering Spells (7), Items (5), Feats (4), Classes (3), Species (3), Backgrounds (3), and Monsters (3).
- **Import & Export**: Auto-detects pasted text or uploaded files for Fight Club 5e XML (`<character>` and `<compendium>`) and Character Craft 5.5e JSON (character sheet and homebrew compendium), shows a preview with warnings before importing, and exports the active character in either format.
- **Local persistence**: Stores characters, compendium entries, and the latest 60 roll results in IndexedDB (`grimoire_db`), with graceful fallback to `localStorage`. Theme preference and the active character ID live in `localStorage`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server on port 3000 |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Type-check the codebase with `tsc --noEmit` |
| `npm test` | Run the 29-test London-style suite via `tsx --test` |
| `npm run clean` | Remove `dist` and `server.js` |

## Architecture & Clean Code

The domain layer is decoupled from the browser and React UI through explicit TypeScript port interfaces in `src/engine/ports.ts`:

- `Clock` — timestamps and roll history time labels
- `IdGenerator` — deterministic entity IDs
- `RandomSource` — dice roll randomness
- `XmlParser` — XML document parsing for Fight Club 5e imports
- `PersistenceDriver` — collection persistence (IndexedDB in production)
- `KeyValueStore` — fallback storage and UI preferences (`localStorage` in production)

### Project Structure

```text
src/
  App.tsx                     Shell, responsive navigation, theme sync, persistence, modals
  index.css                   Tailwind v4 config, Dark Codex & Light Parchment CSS variables
  types/dnd.ts                Domain TypeScript types and unions
  data/
    starters.ts               3 level 5 starter characters with generated portraits
    compendium.ts             28 D&D 2024 compendium entries (7 categories)
  engine/
    ports.ts                  Collaborator interfaces and default browser adapters
    rules.ts                  Pure D&D 2024 rules, constants, rest logic, stat calculators
    dice.ts                   Expression parser, Advantage/Disadvantage, Hit Dice recovery
    storage.ts                createStorageService factory with IndexedDB & KV fallback
    characterService.ts       Roster CRUD, compendium attach, import merge, reroll helper
    importExport.ts           Auto-detecting XML/JSON parsers, exporters, sample payloads
  components/
    GrimoireCrest.tsx         Geometric d20 SVG emblem and resilient CharacterAvatar
    Modal.tsx                 Accessible modal dialog with Escape handling
    DiceTray.tsx              Floating dice button, roll result banner, slide-up tray
    RestModal.tsx             Short Rest and Long Rest (2024 PHB) dialogs
    CharacterModal.tsx        Create/edit character profile modal
    SheetTab.tsx              Core vitals, AC editor, rests, conditions, abilities, saves, skills
    CombatTab.tsx             Weapon attacks, 2024 masteries, resource trackers, features
    SpellsTab.tsx             DC/attack bonus, concentration, spell slots, Pact Magic, spellbook
    GearTab.tsx               Carrying capacity, attunement, coin purse, inventory, notes
    LibraryTab.tsx            Roster, theme switch, compendium search/attach, import/export
tests/
  helpers/doubles.ts          Reusable stubs, spies, and mocks for every engine port
  rules.test.ts               D&D 2024 rules engine tests
  dice.test.ts                Dice parser and roll collaborator tests
  storage.test.ts             Storage driver delegation, fallback, and trimming tests
  characterService.test.ts    Roster, attach, import merge, and reroll helper tests
  importExport.test.ts        XML/JSON auto-detection, warnings, and export tests
```

## Testing

Tests use Node's built-in test runner (`node:test` and `node:assert/strict`) executed through `tsx`, following London-style (outside-in, mockist) TDD. Each engine module is tested in isolation with injected stubs and mocks so tests run deterministically with no browser, DOM, or random flakiness.

```bash
npm test
```

## Fonts & Visual Tokens

- **Headings**: Cinzel
- **UI & body**: Inter
- **Dice formulas & numbers**: JetBrains Mono (with `tabular-nums` alignment)
- **Dark Codex**: background `#130F0D`, surface `#1C1613`, elevated `#271F1A`, brass `#D6A84E`, vermilion `#C94B38`, arcane `#63A8B8`, text `#F4EDE2`, muted `#B5A796`
- **Light Parchment**: background `#F6EFE1`, surface `#FFFBF2`, wax-seal `#8E2B20`, gilt `#8A6217`, slate `#295F6E`, text `#211812`, muted `#645447`
- **Semantic colors**: health `#5FA368`, amber `#D9953B`, crimson `#C94B38`, temp HP `#5CA7C4`, crit `#F4C554`, fumble `#E05242`

## Data Privacy

All data remains on your device inside your browser profile. Export your active character as XML or JSON from the **Library** tab to back up your sheets or move them to another device.
