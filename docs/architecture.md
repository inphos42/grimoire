# Grimoire Architecture (arc42)

**Conclusion (BLUF):** Grimoire is a client-only React SPA structured around a Hexagonal core (`src/engine/`). All D&D 2024 rules, dice math, parsing, and persistence orchestration are pure TypeScript modules behind port interfaces (`src/engine/ports.ts`). Only React components and default browser adapters touch the DOM, IndexedDB, or `localStorage`.

---

## 1. Introduction and Goals

Grimoire lets tabletop players manage D&D 2024 character sheets locally in the browser with no backend or account.

### Quality Goals (ISO/IEC 25010)

| Priority | Quality Attribute | Scenario | Measure (no invented SLAs) |
| --- | --- | --- | --- |
| 1 | **Correctness** | Exhaustion, Speed-0 conditions, damage soak, and 2024 Long Rest rules must match the 2024 PHB. | 100% pass rate on `npm test` (unit + property-based invariants). |
| 2 | **Portability & Privacy** | Characters stay on the user's device and export cleanly to Fight Club 5e XML or Character Craft 5.5e JSON. | Zero network writes for character data; round-trip export verified in tests. |
| 3 | **Maintainability & Testability** | Engine modules run in Node without a browser or DOM. | Zero React/DOM globals imported inside `rules.ts`, `dice.ts`, `characterService.ts`, or `storage.ts`. |
| 4 | **Reliability** | Browser blocks or throws on IndexedDB. | Storage falls back transparently to `localStorage` without data loss or crash. |
| 5 | **Security** | User imports XML/JSON or sets a portrait URL. | XML export escapes metacharacters; `isSafeImageUrl` rejects `javascript:` and `data:` URIs. |

Numeric performance targets (e.g., load latency, bundle budget) are not yet defined; ask the user before inventing thresholds.

---

## 2. Constraints

- **Runtime**: Client-only SPA served on Vite (port 3000 in development). No backend or authentication.
- **Storage**: Browser IndexedDB (`grimoire_db`) with `localStorage` fallback.
- **Compatibility**: Fight Club 5e XML (`<character>`, `<compendium>`) and Character Craft 5.5e JSON.
- **Stack**: React 19, TypeScript, Tailwind CSS v4 (`@custom-variant dark`), Lucide icons, Node `node:test` via `tsx`.

---

## 3. Context and Scope (C4 Context)

```mermaid
flowchart LR
  Player([Tabletop Player]) --> Grimoire[Grimoire Web App]
  Grimoire -->|reads/writes| BrowserStorage[(IndexedDB / localStorage)]
  Grimoire -->|imports/exports files| Files[Fight Club 5e XML / Character Craft 5.5e JSON]
```

Grimoire communicates with no remote servers for user data. External fonts load from Google Fonts in `index.html`.

---

## 4. Solution Strategy

- **Hexagonal Architecture (Ports & Adapters)**: Domain modules accept optional collaborator ports (`Clock`, `IdGenerator`, `RandomSource`, `XmlParser`, `PersistenceDriver`, `KeyValueStore`) defaulting to browser adapters in production.
- **Command-Query Separation**: Rules functions return new immutable character objects without mutating inputs.
- **SSOT**: Rules constants (`MIN_LEVEL`, `MAX_EXHAUSTION`, `COIN_TO_GOLD_RATES`, `SPEED_ZERO_CONDITIONS`, `WEAPON_MASTERIES`) live once in `src/engine/rules.ts`.

---

## 5. Building Block View (C4 Components)

```mermaid
flowchart TB
  subgraph UI[React Presentation Layer]
    App[App.tsx Shell]
    Tabs[Sheet / Combat / Spells / Gear / Library]
    Modals[DiceTray / RestModal / CharacterModal]
  end

  subgraph Core[Domain & Application Core - src/engine]
    Rules[rules.ts]
    Multiclass[multiclass.ts]
    Dice[dice.ts]
    CharSvc[characterService.ts]
    ImportExport[importExport.ts]
    Storage[storage.ts]
    Ports[ports.ts Interfaces]
  end

  subgraph Adapters[Browser Adapters]
    IDB[(IndexedDB)]
    LS[(localStorage)]
    DOMP[DOMParser]
  end

  App --> Tabs
  App --> Modals
  App --> CharSvc
  App --> Rules
  App --> Multiclass
  App --> Dice
  App --> Storage
  Tabs --> Rules
  Tabs --> Multiclass
  Tabs --> Dice
  Tabs --> ImportExport
  Multiclass --> Rules
  ImportExport --> Multiclass
  CharSvc --> Ports
  Rules --> Ports
  Dice --> Ports
  ImportExport --> Ports
  Storage --> Ports
  Storage --> IDB
  Storage --> LS
  ImportExport --> DOMP
```

---

## 6. Runtime View

- **Dice roll flow**: UI triggers `rollD20Check` or `rollExpression` → `dice.ts` parses multi-term expression, queries `RandomSource`, applies Advantage/Disadvantage and Exhaustion penalty, stamps via `Clock` & `IdGenerator` → `App.tsx` updates roll history (capped at 60) → `StorageService.saveRollHistory` persists asynchronously.
- **Import flow**: User pastes text or uploads a file → `detectAndParseImport` detects XML vs JSON, calls `XmlParser` or `JSON.parse`, maps into Grimoire types with warnings → user reviews preview → `applyImportPreview` merges characters or compendium entries into state → persisted via `StorageService`.

---

## 8. Crosscutting Concepts

- **Security (STRIDE / OWASP Top 10)**:
  - *XSS / Injection*: No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` in `src/`.
  - *Unsafe URLs*: `CharacterAvatar` filters `portraitUrl` through `isSafeImageUrl` (allows root-relative paths excluding `//`, plus `http:`/`https:`).
  - *XML Output Encoding*: `exportFightClubXml` escapes `&`, `<`, `>`, `"`, `'`.
  - *Local Threat Model*: Data is stored unencrypted in the user's browser profile; sensitive credentials do not exist in this app.
- **Testing Pyramid**:
  - Many fast unit & property-based tests in `tests/` (`npm test`, zero browser required).
  - Chicago-style state assertions + Pryce Test Data Builders for pure rules (`tests/rules.test.ts`, `tests/multiclass.test.ts`).
  - Deterministic seeded property tests (`tests/properties.test.ts`).
  - London-style port mock tests at boundaries (`tests/storage.test.ts`, `tests/importExport.test.ts`, `tests/dice.test.ts`).
  - Playwright E2E browser journeys (`e2e/grimoire.spec.ts`, `npm run test:e2e`) covering boot, theme persistence, damage/Grappled/Long Rest, Dice Tray, compendium attach, Fight Club XML import, mobile navigation, and multiclassing workflow.
- **Error Handling**: Expected import/parse failures return explicit `ImportPreview.error` / `warnings` values instead of throwing. Storage failures degrade gracefully from IndexedDB to `localStorage`.

---

## 9. Architecture Decisions

- [ADR-0001: Local-Only IndexedDB Persistence with localStorage Fallback](adr/0001-local-only-persistence.md)
- [ADR-0002: Hexagonal Ports & Adapters in the Engine Layer](adr/0002-ports-and-adapters-engine.md)

---

## 11. Risks and Technical Debt

| Risk / Debt | Impact | Mitigation / Next Step |
| --- | --- | --- |
| **Browser data wipe** | Clearing site data removes unsaved sheets. | Remind users to export JSON/XML backups regularly. |
| **No mutation testing** | Test suite fault-detection strength is not yet measured. | Run a mutation tester (e.g., Stryker) on `src/engine/` if rule complexity grows. |
| **No runtime schema validator on imports** | Deeply malformed JSON shapes may partially fall back to defaults. | Current parser clamps numbers and reports warnings; tighten with explicit contract checks if needed. |
| **Google Fonts external link** | Offline users fall back to system serif/sans/mono. | Acceptable today; self-host fonts only if full offline packaging is requested. |
