# Grimoire User Manual

**Conclusion (BLUF):** Grimoire runs locally in your browser to track D&D 2024 characters across six tabs (**Sheet**, **Combat**, **Spells**, **Gear**, **Companions**, **Library**) with a built-in **1,705-entry** compendium including the official **SRD 5.2** (CC-BY-4.0). No account or backend is needed.

This manual follows the **Diátaxis Framework**: start with the **Tutorial**, solve tasks with **How-To Guides**, look up rules in **Reference**, and read why things work in **Explanation**.

---

## 1. Tutorial: Your First 3 Minutes

1. **Open the Sheet**: Grimoire loads **Aldric Thorne** (Human Fighter, Battle Master, level 5) by default.
2. **Switch characters**: Open **Library** (bottom bar on mobile, left sidebar on tablet/desktop) and click **Lyra Vaelen** or **Torin Ashveil** to explore spell slots and Pact Magic.
3. **Roll a check**: Click any ability modifier, saving throw, skill bonus, or the **Initiative** card. A temporary **Roll Result Banner** appears at the top; click it to open the full **Dice Tray**.
4. **Take damage and rest**: On **Sheet**, enter `8`, click **Damage**, then open **Short Rest** or **Long Rest** to see automatic recovery.
5. **Switch theme**: Click the theme button in the sidebar footer (desktop), top header (mobile), or **Library** tab to toggle between **Dark Codex** and **Light Parchment**.

---

## 2. How-To Guides

### How to Create or Level Up a Character
- **Guided Wizard**: Click **New Character** (or switch from Quick Edit to **Use Guided Wizard**) to build a 2024 PHB character step by step across 12 classes, 10 species, 16 backgrounds, Standard Array / Point Buy / Roll abilities, starting HP, skills, and features.
- **Level-Up Picker**: Raise a class level in **Edit Profile** (or open the level-up flow) to preview new HP, features, and skill updates before saving.

### How to Find and Add Missing Features (After Imports)
1. Open **Edit Profile** on **Sheet** → click **Find Missing Features**, or go to **Combat → Features & Traits** → click **Find Missing**.
2. Review the diff tabs: **For Character** (2024 PHB class, species including base-species fallback such as *Rock Gnome → Gnome*, and background traits missing from the sheet), **Feats & Custom** (Compendium feats and custom/imported entries), and **All**.
3. Search or toggle checkboxes, keep **Also add matching limited-use resource tracker(s)** checked if desired, and click **Add N Selected**.
4. If launched from **Edit Profile**, click **Save Changes** to apply the draft. Pressing `Escape` closes only the inner picker modal.

### How to Roll With Advantage, Disadvantage, or Custom Formulas
1. Click the floating dice button in the bottom-right corner to open the **Dice Tray**.
2. Choose **Normal**, **Adv**, or **Disadv**.
3. If your character has Exhaustion ≥ 1, use the `Exh -N On/Off` toggle to control automatic `-2 × level` penalties on D20 Tests.
4. Click a quick die (`d4`–`d100`) or enter a formula such as `2d6+3`, `1d8+1d4-2`, `4d6kh3`, or `2d20kl1+5`, then click **Roll**.
5. Click **Spend Insp** on the Roll Result Banner when you have Heroic Inspiration to reroll immediately.
6. To repeat a roll from **Roll History** (stores up to 60 rolls), click its reroll arrow. Exhaustion is stripped before rerolling so it is never applied twice.

### How to Edit Armor Class, Profile, or Portrait
- **AC**: Click the **Armor Class** card on **Sheet** to set Base AC, DEX inclusion and cap (Uncapped, Max +2, or No DEX), bonus, and shield.
- **Profile & Multiclassing**: Click **Edit Profile** on **Sheet** to edit identity, max HP, base speed, XP, initiative bonus, attunement limit, **Heroic Insp Max** (1 RAW, or 2–3 house rule), senses, languages, proficiencies, and **Classes & Multiclass (2024 PHB)**. Click **+ Add Class** to add classes with subclasses, levels (1–20), hit dice (`d6`/`d8`/`d10`/`d12`), and optional casting abilities. Total level, Proficiency Bonus, combined Hit Dice pools, Effective Caster Level, Pact Magic, and non-blocking prerequisite warnings update live.
- **Portrait**: Paste a relative path (`/…`), `http(s)://` URL, or safe raster `data:image/*` URI (including decoded Game Master 5e XML portraits), or click **Aldric**, **Lyra**, or **Torin** presets. Unsafe schemes (for example, `javascript:`) fall back to initials.

### How to Take a Short or Long Rest
- **Short Rest**: Click **Short Rest** on **Sheet**, choose how many Hit Dice to spend from each available die-size pool (`-` / `+`), and click **Roll N Hit Dice & Rest**. Each die heals at least `1 HP` after applying your Constitution modifier. Short-rest resources (respecting partial `shortRestRecovery` like 2024 Second Wind) and Pact Magic slots recharge automatically.
- **Long Rest**: Click **Long Rest** and confirm (requires at least `1 HP` per 2024 PHB). Grimoire restores HP, **all** Hit Dice across every pool, spell/Pact Magic slots, Short/Long/Daily resources, and active companions marked to auto-heal; clears Temp HP, Death Saves, and Concentration; lowers Exhaustion by 1; and grants Humans `+1` Heroic Inspiration up to their max.

### How to Manage Attacks, Masteries, Resources, and Features (**Combat**)
- **Attacks**: Click **Add Attack** to configure ability, proficiency, magic bonus, damage dice/type, range, properties, notes, and a **2024 Weapon Mastery**. Click **Mastery: <Name> (rules)** inline to expand its effect.
- **Resources**: Click pips directly (for pools ≤ 10), use `-` / `+`, or click the reset arrow. Set recharge to **Short**, **Long**, **Daily**, or **Manual**.
- **Features**: Filter by **All**, **Action**, **Bonus**, **Reaction**, **Passive**, or **Special**, or click **Find Missing** to diff against the Compendium and 2024 PHB.

### How to Cast and Concentrate (**Spells**)
- Pick **INT**, **WIS**, or **CHA** as default **Casting Ability** to compute **Save DC** and **Spell Attack**. For multiclass characters, assign a **Source Class** in each spell's details so its attack bonus, save DC, and healing modifier use that class's casting ability.
- Click **Configure Slots** to set max slots for levels 1–9 and Warlock **Pact Magic** (level 1–5), or click **Auto-calculate (2024)** to compute them from your classes.
- Click the dot beside a leveled spell to toggle **Prepared**.
- Click **Concentrate** on a concentration spell to pin it to the top bar. Click **Save** there to roll a CON saving throw, or **×** to drop concentration.
- Tap spell attack, damage, or healing buttons to roll directly. Healing buttons automatically append that spell's casting modifier.

### How to Track Weight, Bags, Attunement, and Coins (**Gear**)
- Create **Containers / Bags** (including nested bags) with weight rules: **Normal** (bag + contents count), **Weightless Contents** (e.g., Bag of Holding — only bag's own weight counts), or **Stored** (neither counts toward carried load).
- Adjust **CP**, **SP**, **EP**, **GP**, and **PP** directly; total value in **GP** recalculates automatically.
- Carrying capacity equals `STR × 15 lb` and turns crimson when exceeded.
- Toggle **Equipped / Stowed** and **Attune / Attuned** per item. Grimoire warns if you exceed your attunement limit (default **3**).

### How to Manage Companions & Compendium Creatures (**Companions**)
- Click **Add Preset / Creature** to browse built-in 2024 presets (e.g., Owl, 2024 Ranger Beasts) and **all Compendium creatures** (331+ SRD 5.2 and imported `<monster>` stat blocks), paginated 60 at a time.
- Track HP, Damage/Heal, AC, Initiative, PB, abilities, saves, trained skills, conditions, and roll attacks or damage directly.
- Click **Save <Name> to Compendium** to store a custom companion in your Library Compendium.

### How to Browse the Compendium, Manage Roster & Import/Export (**Library**)
- **Compendium**: Search or filter across **All**, **Spells**, **Items**, **Feats**, **Classes**, **Species**, **Backgrounds**, and **Monsters**. Narrow results with the **Source** filter (`All Sources`, `SRD 5.2`, `Core 2024`, `Custom / Imported`) plus contextual filters for **Spell Level** (`Cantrip`–`9`), **Monster CR** (`0–1`, `2–4`, `5–10`, `11+`), and **Base Classes / Subclasses**. Lists paginate 60 entries at a time with **Show more**.
- **Attach**: Click **Details** to read full stats, or click **+ Attach** to copy spells to **Spells**, items to **Gear** (weapons also add attacks to **Combat**), feats/traits to **Features**, and creatures to **Companions**.
- **Roster management**: Delete any character (including the last one) or click **Remove All** and confirm. An emptied roster stays empty across reloads until you create, import, or click **Restore Starter**.
- **Export**: Click **Export XML** (Fight Club 5e XML) or **Export JSON** (Character Craft 5.5e JSON) to download your active character.
- **Import**: Paste text or click **Upload File** (`.xml`, `.json`, `.txt`). Grimoire auto-detects Fight Club 5e XML (character & compendium `<monster>`), Game Master 5e XML (including embedded base64 portraits), and Character Craft 5.5e JSON. Files over 16 KB bypass the textarea to prevent UI lag.

---

## 3. Reference

### Starter Characters (Level 5)
| Name | Species | Class (Subclass) |
| --- | --- | --- |
| **Aldric Thorne** | Human | Fighter (Battle Master) |
| **Lyra Vaelen** | High Elf | Wizard (Evoker) |
| **Torin Ashveil** | Tiefling | Warlock (Fiend Patron) |

### Built-In Compendium (1,705 Merged Entries)
Hand-crafted Core 2024 entries (`57`) merged in memory with the official **SRD 5.2** dataset (`1,687`, CC-BY-4.0), deduplicated by category and name:

Spells: `340` · Items: `964` · Feats: `20` · Classes: `24` (`12` base + `12` subclasses) · Species: `10` · Backgrounds: `16` · Monsters: `331`.

### D&D 2024 Rules Constants
- **Proficiency Bonus**: `+2` (lvl 1–4), `+3` (5–8), `+4` (9–12), `+5` (13–16), `+6` (17–20).
- **Exhaustion (0–6)**: `-2 × level` to D20 Tests; `-5 × level ft` to Speed.
- **Speed-0 Conditions**: Grappled, Paralyzed, Petrified, Restrained, Unconscious.
- **14 Conditions**: Blinded, Charmed, Deafened, Frightened, Grappled, Incapacitated, Invisible, Paralyzed, Petrified, Poisoned, Prone, Restrained, Stunned, Unconscious.
- **8 Weapon Masteries**: Cleave, Graze, Nick, Push, Sap, Slow, Topple, Vex.
- **2024 Multiclass Spellcasting**: Full casters (`Bard`, `Cleric`, `Druid`, `Sorcerer`, `Wizard`) add full level; half casters (`Paladin`, `Ranger`, `Artificer`) add `ceil(level / 2)` (**rounded up** per 2024 PHB); third casters (`Eldritch Knight`, `Arcane Trickster`) add `floor(level / 3)`. Warlock **Pact Magic** is tracked separately.
- **Currency Conversion**: `1 PP = 10 GP`, `1 EP = 0.5 GP`, `1 SP = 0.1 GP`, `1 CP = 0.01 GP`.

### Local Storage
- **IndexedDB**: `grimoire_db` (stores: `characters`, `compendium` [custom/default entries only — SRD 5.2 stays out of IndexedDB], `rollHistory` capped at 60).
- **`localStorage`**: `grimoire_theme`, `grimoire_active_id`, `grimoire_roster_cleared`, and fallback arrays (`grimoire_fallback_characters`, `grimoire_fallback_compendium`, `grimoire_fallback_history`) if IndexedDB fails.

---

## 4. Explanation

- **Why is SRD 5.2 not stored in IndexedDB?** Keeping the read-only 2 MB SRD JSON as a lazy-loaded, code-split asset (`~277 KB` gzip) prevents duplicating it in browser storage on every save and lets updates apply automatically.
- **Why is there no login or cloud sync?** Grimoire is designed for instant, private tabletop use with zero server dependencies. Export JSON backups regularly to protect your characters and custom imports from browser data clears.
- **Why does Speed show `0 ft` unexpectedly?** Any Speed-0 condition overrides base speed and exhaustion until cleared on the **Sheet** tab.
- **Why do my D20 rolls subtract `-2` or `-4`?** Exhaustion is active. Lower Exhaustion on **Sheet**, take a **Long Rest**, or toggle `Exh -N Off` in the **Dice Tray**.
- **Why do some imported entries show warnings?** Missing fields (such as max HP) or omitted Fight Club 5e features fall back safely or can be restored with **Find Missing Features**.

---

## Attribution

Includes material from the **System Reference Document 5.2 (SRD 5.2)** by Wizards of the Coast LLC, licensed under **CC-BY-4.0**.
