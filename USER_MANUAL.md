# Grimoire User Manual

Welcome to **Grimoire**, your local-only D&D 2024 companion character sheet. Everything you edit saves automatically in your browser. No account or internet connection is required after loading the app.

---

## 1. Quick Start

When you open Grimoire for the first time, three level 5 starter characters load automatically:

| Character | Species | Class (Subclass) | Highlights |
| --- | --- | --- | --- |
| **Aldric Thorne** | Human | Fighter (Battle Master) | Greatsword +1 (Graze), Longsword (Sap), Second Wind, Action Surge, Superiority Dice |
| **Lyra Vaelen** | High Elf | Wizard (Evoker) | Spell slots levels 1–3, Arcane Recovery, Sculpt Spells, Fireball, Counterspell |
| **Torin Ashveil** | Tiefling | Warlock (Fiend Patron) | Pact Magic (2 × level 3), Eldritch Blast, active Hex concentration, Temp HP |

Switch between characters, create a new one, or duplicate an existing sheet from the **Library** tab.

---

## 2. Navigation & Themes

- **Desktop and tablet**: Use the left sidebar to switch between **Sheet**, **Combat**, **Spells**, **Gear**, and **Library**. The card below the Grimoire emblem displays your active character's level, class, and HP; click it to jump to the roster in **Library**.
- **Mobile**: Use the five-tab bottom navigation bar.
- **Switching themes**: Click the theme button at the bottom of the sidebar (desktop), in the top-right header (mobile), or inside **Library**:
  - **Dark Codex** — low-light warm umber and brass.
  - **Light Parchment** — bright vellum and wax-seal crimson.

---

## 3. Rolling Dice

You can roll directly from the character sheet or open the **Dice Tray** using the floating dice button in the bottom-right corner.

### Roll Result Banner
Every roll triggers a temporary banner at the top center of the screen showing the total, roll label, formula, and individual die breakdown.
- Natural **20** highlights in **Crit Gold** (`· Critical`).
- Natural **1** highlights in **Fumble Crimson** (`· Fumble`).
- Click the banner to open the full Dice Tray, or click **×** to dismiss it.

### Dice Tray Controls
1. **Roll Mode**: Choose **Normal**, **Adv** (Advantage), or **Disadv** (Disadvantage). Advantage and Disadvantage roll two d20s, keep the higher or lower die, and mark the dropped die with `~value~`.
2. **Exhaustion Toggle**: When your active character has Exhaustion ≥ 1, an `Exh -N On/Off` button appears. Leaving it **On** subtracts `2 × Exhaustion` from D20 Tests automatically.
3. **Quick Dice**: Tap `d4`, `d6`, `d8`, `d10`, `d12`, `d20`, or `d100` for an instant roll.
4. **Custom Formulas**: Type multi-term expressions and press **Roll**:
   - Standard rolls: `2d6+3`, `8d6`, `1d8+1d4-2`
   - Keep highest/lowest: `4d6kh3` (ability score generation), `2d20kl1+5`
   - Presets: Click `4d6kh3`, `2d6+4`, or `8d6` to roll immediately.
5. **Roll History**: Stores up to **60** recent rolls locally. Click the reroll arrow beside any entry to roll it again (exhaustion is stripped before rerolling so it is never applied twice). Click **Clear** to empty the history.

---

## 4. Tab Guide

### Sheet Tab
Your core dashboard during play.

- **Character Header**: Displays portrait, name, species, class, subclass, level, background, alignment, and Proficiency Bonus (`+2` at levels 1–4, scaling up to `+6` at levels 17–20).
  - Click **Edit Profile** to change your name, portrait URL or preset, species, class, subclass, background, alignment, level, max HP, hit die (`d6`/`d8`/`d10`/`d12`), base speed, XP, initiative bonus, attunement limit, shield AC, senses, languages, and proficiencies.
- **Hit Points**: Enter a number in the box and click:
  - **Damage** — removes Temporary HP first, then subtracts the remainder from current HP (never below 0).
  - **Heal** — restores HP up to maximum and clears Death Saves if HP rises above 0.
  - **Temp** — sets Temporary HP to the entered value if higher than current Temporary HP (Temporary HP does not stack in D&D 2024).
- **Armor Class (AC)**: Click the AC card to open the **Armor Class Breakdown** modal. Configure Base AC, whether to add DEX, the DEX cap (Uncapped, Max +2 for medium armor, or No DEX for heavy armor), miscellaneous bonus, and shield bonus.
- **Speed**: Automatically updates based on active conditions and Exhaustion.
  - **Conditions that force Speed to 0 ft**: Grappled, Paralyzed, Petrified, Restrained, Unconscious.
  - **Exhaustion**: Subtracts `5 ft` per level from base speed.
- **Initiative**: Click the Initiative card to roll `1d20 + Initiative bonus`.
- **Heroic Inspiration**: Toggle between **Ready** and **—**.
- **Exhaustion (0–6)**: Use `-` and `+` to adjust. Displays the active D20 Test penalty (`-2 × level`) and speed reduction (`-5 × level ft`).
- **Death Saves**: Click the three green circles (successes) or three red circles (failures) to mark or unmark them.
- **Conditions (2024)**: Toggle any of the 14 D&D 2024 conditions (Blinded, Charmed, Deafened, Frightened, Grappled, Incapacitated, Invisible, Paralyzed, Petrified, Poisoned, Prone, Restrained, Stunned, Unconscious). Hover or click a condition to view its mechanical summary below the grid. Conditions that set Speed to 0 display a `0 ft` marker. Click **Clear all** to remove every active condition.
- **Ability Scores**: Edit any score (1–30) inline. Click its modifier (for example, `+4`) to roll an ability check.
- **Saving Throws**: Click the dot beside an ability to toggle proficiency. Click the modifier to roll a saving throw. Passive Perception, Investigation, and Insight appear beneath the saves.
- **Skills (18)**: Click a skill's dot to cycle through **None → Proficient → Expertise**. Click its modifier to roll the skill check.

### Taking a Rest
Both rest buttons sit in the **Sheet** header.

- **Short Rest**:
  1. Choose how many Hit Dice to spend using `-` and `+`.
  2. Click **Roll NdX & Rest** (or **Finish Short Rest** for 0 dice). Each die heals at least `1 HP` after applying your Constitution modifier.
  3. All **Short**-recharge resources and **Pact Magic** slots refill automatically.
- **Long Rest (2024 Rules)**:
  - Restores Hit Points to maximum.
  - Restores **all** expended Hit Dice (2024 PHB rule).
  - Restores all spell slots (levels 1–9) and Pact Magic slots.
  - Recharges all **Short**, **Long**, and **Daily** resources (**Manual** resources are preserved).
  - Clears Temporary HP, Death Saves, and active Concentration.
  - Reduces Exhaustion by 1 (down to 0).

---

### Combat Tab
Built for fast turn resolution.

- **Weapon Attacks & Masteries**:
  - Click **Add Attack** (or edit/delete existing entries) to configure ability, proficiency, magic bonus, damage dice, damage type, range, properties, notes, and **2024 Weapon Mastery** (`Cleave`, `Graze`, `Nick`, `Push`, `Sap`, `Slow`, `Topple`, `Vex`).
  - Tap the to-hit modifier button to roll the attack.
  - Tap the damage button to roll damage dice plus bonuses.
  - Click **Mastery: <Name> (rules)** to expand the exact 2024 mastery effect inline.
- **Limited-Use Resources**:
  - Track class pools such as Second Wind, Action Surge, Superiority Dice, or Lay on Hands.
  - Click pips directly (for pools ≤ 10) or use `-` / `+` buttons.
  - Click the reset arrow to refill a single resource manually.
  - Set each resource's recharge schedule to **Short**, **Long**, **Daily**, or **Manual**.
- **Features & Traits**:
  - Filter features by action economy: **All**, **Action**, **Bonus**, **Reaction**, **Passive**, or **Special**.
  - Add, edit, or delete features with source labels and descriptions.

---

### Spells Tab
Manage spellcasting stats, slots, concentration, and your spellbook.

- **Casting Summary**: Select your spellcasting ability (**INT**, **WIS**, or **CHA**). Grimoire calculates **Save DC** (`8 + PB + mod`) and **Spell Attack** (`PB + mod`). Click **Spell Attack** to roll.
- **Concentration Tracker**: Displays the spell you are currently focusing on. Click **Save** to roll a Constitution saving throw immediately, or **×** to drop concentration.
- **Spell Slots & Pact Magic**:
  - Click **Configure Slots** to set maximum slots for levels 1–9 and Warlock Pact Magic (slot level 1–5 and max slots).
  - Click individual pips to spend or restore slots.
- **Spellbook**:
  - Search spells by name, school, or description, or toggle **Prepared Only**.
  - Spells group automatically into **Cantrips** and **Level 1–9**.
  - Toggle the dot beside any leveled spell to mark it Prepared or Unprepared.
  - Click **Concentrate** on a concentration spell to track it at the top of the tab.
  - Tap spell attack, damage formula, or healing formula buttons to roll directly. Healing formulas automatically include your spellcasting ability modifier.

---

### Gear Tab
Track weight, wealth, magic items, and character notes.

- **Carrying Capacity & Attunement**:
  - Carrying capacity equals `STR × 15 lb`. The progress bar shifts from green to amber (≥ 80%) to crimson if you exceed capacity (encumbered).
  - Attunement tracks attuned items against your character's limit (default **3**; editable in **Edit Profile**).
- **Coin Purse**: Edit **CP**, **SP**, **EP**, **GP**, and **PP** directly. Total value in GP updates automatically (`1 PP = 10 GP`, `1 EP = 0.5 GP`, `1 SP = 0.1 GP`, `1 CP = 0.01 GP`).
- **Inventory**:
  - Filter by category (Weapon, Armor, Shield, Adventuring Gear, Magic Item, Consumable, Tool, Treasure, Other).
  - Adjust quantities with `-` / `+`, toggle **Equipped / Stowed**, and toggle **Attune / Attuned**. (Grimoire warns you if you try to exceed your attunement limit.)
  - Add, edit, or delete items with weight and GP value per unit.
- **Campaign Notes & Backstory**: Free-form text areas saved automatically as you type.

---

### Library Tab
Manage your roster, theme, compendium, and data portability.

- **Character Roster**:
  - Click **New Character** to build from scratch.
  - Click any character card or **Open Sheet** to activate it.
  - Use the copy icon to **Duplicate** a character (deep copy) or the trash icon to **Delete** one. (You cannot delete the last remaining character.)
- **Compendium (28 built-in entries)**:
  - Search by name, subtitle, or summary and filter across **All**, **Spells**, **Items**, **Feats**, **Classes**, **Species**, **Backgrounds**, and **Monsters**.
  - Click **Details** (or the entry title) to inspect full stats and descriptions.
  - Click **+ Attach** to copy the entry directly onto your active character:
    - Spells attach to **Spells**.
    - Items attach to **Gear** (and weapons with attack profiles, like Halberd or Rapier, also add an attack to **Combat**).
    - Feats and trait entries attach to **Features** on the **Combat** tab.
- **Import & Export**:
  - **Export**: Click **Export XML** for Fight Club 5e XML or **Export JSON** for Character Craft 5.5e JSON to download your active character.
  - **Import**: Paste text into the box or click **Upload File** (`.xml`, `.json`, `.txt`). Grimoire auto-detects:
    - Fight Club 5e XML (`<character>` or `<compendium>`)
    - Character Craft 5.5e JSON (character sheet or homebrew compendium array)
  - Review the **Detected format**, record count, and any warnings (for example, missing max HP or unknown compendium categories), then click **Confirm Import**.
  - **Try sample data immediately**: Click **Fight Club Hero XML**, **Compendium XML**, **Character Craft JSON**, or **Homebrew JSON** above the input box to load built-in test payloads and preview them before importing.

---

## 5. Backups & Troubleshooting

- **Where is my data stored?** Characters, compendium entries, and roll history (up to 60 rolls) are saved in your browser's IndexedDB (`grimoire_db`). If IndexedDB is unavailable, Grimoire falls back to `localStorage`. Clearing browser site data erases stored characters unless you export them first.
- **How do I back up my character?** Open **Library** and click **Export JSON** (preserves all D&D 2024 fields, resources, spell slots, and Weapon Masteries) or **Export XML** (for Fight Club 5e compatibility).
- **My imported XML or JSON shows an error.** Check for unclosed XML tags or missing commas/quotes in JSON. Ensure XML files have a `<character>` or `<compendium>` root element.
- **My character's Speed shows `0 ft` unexpectedly.** Check **Conditions (2024)** on the **Sheet** tab. Grappled, Paralyzed, Petrified, Restrained, and Unconscious override Speed to `0 ft` until cleared.
- **My D20 rolls subtract `-2`, `-4`, etc.** Your character has **Exhaustion** set above 0. Lower Exhaustion on the **Sheet** tab, take a **Long Rest** (reduces Exhaustion by 1), or toggle `Exh -N Off` inside the **Dice Tray**.
