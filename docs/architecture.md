# Grimoire Architecture (arc42)

**Conclusion (BLUF):** Grimoire is a client-only React SPA structured around a Hexagonal core (`src/engine/`). All D&D 2024 rules, dice math, parsing, feature diffing, container math, companion scaling, and persistence orchestration are pure TypeScript modules behind port interfaces (`src/engine/ports.ts`). Only React components and default browser adapters touch the DOM, IndexedDB, or `localStorage`.

---

## 1. Introduction and Goals

Grimoire lets tabletop players manage D&D 2024 character sheets locally in the browser with no backend or account, backed by a bundled offline **SRD 5.2 (CC-BY-4.0)** compendium.

### Quality Goals (ISO/IEC 25010)

| Priority | Quality Attribute | Scenario | Measure (no invented SLAs) |
| --- | --- | --- | --- |
| 1 | **Correctness** | Exhaustion, Speed-0 conditions, damage soak, multiclassing, containers, companion scaling, feature diffs, and 2024 Long Rest rules must match the 2024 PHB. | 100% pass rate on `npm test` (91 tests across 15 suites). |
| 2 | **Portability & Privacy** | Characters stay on the user's device and export cleanly to Fight Club 5e XML or Character Craft 5.5e JSON. | Zero network writes for character data; round-trip export verified in tests. |
| 3 | **Maintainability & Testability** | Engine modules run in Node without a browser or DOM. | Zero React/DOM globals imported inside `src/engine/`. |
| 4 | **Reliability** | Browser blocks or throws on IndexedDB or SRD chunk load. | Storage falls back transparently to `localStorage`; optional `onError` hook exposes failures; `App.tsx` surfaces hydration/SRD load warnings via toast. |
| 5 | **Security** | User imports XML/JSON or sets a portrait URL. | XML export escapes metacharacters; `isSafeImageUrl` permits only relative `/` (non-`//`), `http:`/`https:`, and safe raster `data:image/*` URLs. |

Numeric performance targets (e.g., load latency, bundle budget) are not yet defined; ask the user before inventing thresholds.

---

## 2. Constraints

- **Runtime**: Client-only SPA served on Vite (port 3000 in development; `server.allowedHosts: true` enabled for proxied `*.run.app` preview hosts). No backend or authentication.
- **Storage**: Browser IndexedDB (`grimoire_db`) with `localStorage` fallback. Read-only SRD 5.2 data is intentionally excluded from IndexedDB.
- **Compatibility**: Fight Club 5e XML (`<character>`, `<compendium>` including `<monster>`), Game Master 5e XML (`<pc>` including embedded base64 portraits), and Character Craft 5.5e JSON.
- **Stack**: React 19, TypeScript, Tailwind CSS v4 (`@custom-variant dark`), Lucide icons, Node `node:test` via `tsx`, Playwright E2E.

---

## 3. Context and Scope (C4 Context)

```mermaid
flowchart LR
  Player([Tabletop Player]) --> Grimoire[Grimoire Web App]
  Grimoire -->|reads/writes user data| BrowserStorage[(IndexedDB / localStorage)]
  Grimoire -->|lazy-loads offline chunk| SRD[Bundled SRD 5.2 JSON - CC-BY-4.0]
  Grimoire -->|imports/exports files| Files[FC5 XML / GM5 XML / CC5.5e JSON]
```

Grimoire communicates with no remote servers for user data at runtime. External fonts load from Google Fonts in `index.html`. `scripts/build-srd-2024.mjs` is an offline developer-only script used to regenerate `src/data/srd2024.json` from Open5e v2.

---

## 4. Solution Strategy

- **Hexagonal Architecture (Ports & Adapters)**: Domain modules accept optional collaborator ports (`Clock`, `IdGenerator`, `RandomSource`, `XmlParser`, `PersistenceDriver`, `KeyValueStore`) defaulting to browser adapters in production.
- **Command-Query Separation**: Rules functions return new immutable objects without mutating inputs.
- **SSOT**: Rules constants live once in `src/engine/rules.ts`; 2024 PHB classes/species/backgrounds live once in `src/data/catalog2024.ts` and derive `Classes`/`Species`/`Backgrounds` entries inside `DEFAULT_COMPENDIUM`.
- **Two-layer Compendium**: User/default entries (`userCompendium`, 57 default + custom imports) persist in IndexedDB. The built-in SRD 5.2 dataset (`src/data/srd2024.json`, 1,687 entries) lazy-loads as a separate Vite chunk (`~277 KB` gzip) and merges read-only in memory via `mergeCompendiumWithSrd` (yielding 1,705 unique entries).

---

## 5. Building Block View (C4 Components)

```mermaid
flowchart TB
  subgraph UI[React Presentation Layer - src/components]
    App[App.tsx Shell]
    Tabs[Sheet / Combat / Spells / Gear / Companions / Library]
    Modals[Modal / DiceTray / RestModal / CharacterModal / CharacterWizardModal / LevelUpModal / MissingFeaturesModal]
  end

  subgraph Core[Domain & Application Core - src/engine]
    Rules[rules.ts]
    Multiclass[multiclass.ts]
    Creation[creation.ts]
    FeatureDiff[featureDiff.ts]
    Companions[companions.ts]
    Containers[containers.ts]
    Dice[dice.ts]
    CharSvc[characterService.ts]
    ImportExport[importExport.ts]
    Storage[storage.ts]
    Ports[ports.ts Interfaces]
  end

  subgraph Data[Static & Lazy Data - src/data]
    Catalog[catalog2024.ts]
    Defaults[compendium.ts / companions.ts / containers.ts / starters.ts]
    SrdHelper[srdCompendium.ts]
    SrdJson[(srd2024.json - lazy chunk)]
  end

  subgraph Adapters[Browser Adapters]
    IDB[(IndexedDB)]
    LS[(localStorage)]
    DOMP[DOMParser]
  end

  App --> Tabs
  App --> Modals
  App --> Core
  App --> SrdHelper
  SrdHelper -.dynamic import.-> SrdJson
  Tabs --> Core
  Modals --> Core
  Defaults --> Catalog
  Core --> Ports
  Storage --> IDB
  Storage --> LS
  ImportExport --> DOMP
```

---

## 6. Runtime View

- **Startup & SRD hydration**: `App.tsx` renders immediately with starter/persisted `userCompendium`, hydrates `characters`, `userCompendium`, and `rollHistory` from IndexedDB (stripping any legacy `srd-*` entries), and lazy-loads `srd2024.json` into memory via `loadSrdCompendium()`.
- **Dice roll flow**: UI triggers `rollD20Check` or `rollExpression` → `dice.ts` parses multi-term expression, queries `RandomSource`, applies Advantage/Disadvantage and Exhaustion penalty, stamps via `Clock` & `IdGenerator` → `App.tsx` updates roll history (capped at 60) → `StorageService.saveRollHistory` persists asynchronously.
- **Find Missing Features flow**: `collectMissingFeatures(character, compendium)` diffs 2024 catalog definitions (including base-species fallback and subclass prefix matching) plus compendium `featureData` entries against `character.features`. `applyMissingFeatures` appends selected features and non-conflicting resource trackers immutably.
- **Import flow**: Large files (`> 16 KB`) bypass the textarea to keep the DOM responsive. `detectAndParseImport` auto-detects FC5 XML, GM5 XML (decoding raw base64 portraits), or CC5.5e JSON → user reviews preview → `applyImportPreview` merges characters or custom compendium entries into `userCompendium`.

---

## 8. Crosscutting Concepts

- **Security (STRIDE / OWASP Top 10)**:
  - *XSS / Injection*: No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` in `src/`.
  - *Unsafe URLs*: `isSafeImageUrl` (`src/engine/rules.ts`) allows relative paths excluding `//`, `http:`/`https:`, and safe raster `data:image/*` URLs matching `SAFE_RASTER_DATA_URL_RE`; other schemes (such as `javascript:`) fall back to monogram initials.
  - *XML Output Encoding*: `exportFightClubXml` escapes `&`, `<`, `>`, `"`, `'`.
- **Accessibility & Modal Discipline**:
  - `src/components/Modal.tsx` uses a shared `openModalStack` and `scrollLockCount` so nested/sibling modals handle `Escape` and `Tab` focus trapping strictly on the topmost dialog, lock background body scrolling, and restore focus to the trigger element on close.
  - Large lists (`LibraryTab`, `CompanionsTab` creature picker) paginate at 60 items per page with explicit `Show more` controls and contextual filters.
- **Testing Pyramid**:
  - Fast unit & property-based tests in `tests/` (`npm test`, 91 tests / 15 suites, zero browser required):
    - State tests + Pryce builders: `rules.test.ts`, `multiclass.test.ts`, `creation.test.ts`, `companions.test.ts`, `containers.test.ts`, `featureDiff.test.ts`, `srdCompendium.test.ts`.
    - Seeded property tests: `properties.test.ts`.
    - Port/adapter tests: `storage.test.ts`, `importExport.test.ts`, `dice.test.ts`, `characterService.test.ts`.
  - Playwright E2E browser journeys (`e2e/grimoire.spec.ts`, 19 journeys covering desktop & mobile workflows, GM5 XML 127 KB upload, Compendium monsters, Remove All persistence, Find Missing Features, SRD 5.2 filters, and modal scroll lock).
- **Error Handling**: Expected import/parse failures return explicit `ImportPreview.error` / `warnings` values. `createStorageService` accepts an optional `onError` callback so fallback/total persistence failures are observable. `App.tsx` surfaces unexpected hydration and SRD chunk load failures via toast notifications.

---

## 9. Architecture Decisions

- [ADR-0001: Local-Only IndexedDB Persistence with localStorage Fallback](adr/0001-local-only-persistence.md)
- [ADR-0002: Hexagonal Ports & Adapters in the Engine Layer](adr/0002-ports-and-adapters-engine.md)

---

## 11. Risks and Technical Debt

| Risk / Debt | Impact | Mitigation / Next Step |
| --- | --- | --- |
| **Browser data wipe** | Clearing site data removes unsaved sheets. | Remind users to export JSON backups regularly. |
| **Large source modules** | Five files exceed 1,000 LOC (`importExport.ts`, `CharacterWizardModal.tsx`, `CompanionsTab.tsx`, `catalog2024.ts`, `GearTab.tsx`). | Split cohesively only when changing those modules heavily. |
| **Remaining compact Sheet touch targets** | 48 save/skill inline controls on `SheetTab` remain `< 30 px` on mobile. | Review visual density vs. touch target expansion if players report mis-taps. |
| **No mutation testing** | Test suite fault-detection strength is not yet measured. | Run a mutation tester (e.g., Stryker) on `src/engine/` if rule complexity grows. |
| **No runtime schema validator on imports** | Deeply malformed JSON shapes may partially fall back to defaults. | Tighten with explicit contract checks if needed. |
| **Google Fonts external link** | Offline users fall back to system serif/sans/mono. | Acceptable today; self-host fonts only if full offline packaging is requested. |
| **Dev `allowedHosts: true`** | Disables Vite host-header check during development. | Scoped strictly to `vite.config.ts` dev server for proxied AI Studio previews; never used in production builds. |
