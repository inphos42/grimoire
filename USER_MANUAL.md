# Grimoire User Manual

**Conclusion (BLUF):** Grimoire runs locally in your browser to track D&D 2024 characters across five tabs (**Sheet**, **Combat**, **Spells**, **Gear**, **Library**). No account or backend is needed.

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

### How to Roll With Advantage, Disadvantage, or Custom Formulas
1. Click the floating dice button in the bottom-right corner to open the **Dice Tray**.
2. Choose **Normal**, **Adv**, or **Disadv**.
3. If your character has Exhaustion ≥ 1, use the `Exh -N On/Off` toggle to control automatic `-2 × level` penalties on D20 Tests.
4. Click a quick die (`d4`–`d100`) or enter a formula such as `2d6+3`, `1d8+1d4-2`, `4d6kh3`, or `2d20kl1+5`, then click **Roll**.
5. To repeat a roll from **Roll History** (stores up to 60 rolls), click its reroll arrow. Exhaustion is stripped before rerolling so it is never applied twice.

### How to Edit Armor Class, Profile, or Portrait
- **AC**: Click the **Armor Class** card on **Sheet** to set Base AC, DEX inclusion and cap (Uncapped, Max +2, or No DEX), bonus, and shield.
- **Profile & Multiclassing**: Click **Edit Profile** on **Sheet** to edit identity, max HP, base speed, XP, initiative bonus, attunement limit, senses, languages, proficiencies, and **Classes & Multiclass (2024 PHB)**. Click **+ Add Class** to add classes with subclasses, levels (1–20), hit dice (`d6`/`d8`/`d10`/`d12`), and optional casting abilities. Total level, Proficiency Bonus, combined Hit Dice pools, Effective Caster Level, Pact Magic, and non-blocking prerequisite warnings update live. Keep **Auto-calculate 2024 spell slots & Pact Magic on save** checked to recalculate slots automatically.
- **Portrait**: Paste a relative path (`/…`) or `http(s)://` URL, or click **Aldric**, **Lyra**, or **Torin** presets. Unsafe schemes (for example, `javascript:` or `data:`) fall back to initials.

### How to Take a Short or Long Rest
- **Short Rest**: Click **Short Rest** on **Sheet**, choose how many Hit Dice to spend from each available die-size pool (`-` / `+`), and click **Roll N Hit Dice & Rest**. Each die heals at least `1 HP` after applying your Constitution modifier. Short-rest resources and Pact Magic slots recharge automatically.
- **Long Rest**: Click **Long Rest** and confirm. Grimoire restores HP and **all** Hit Dice across every pool using the D&D 2024 PHB rules listed in Reference below.

### How to Manage Attacks, Masteries, Resources, and Features (**Combat**)
- **Attacks**: Click **Add Attack** to configure ability, proficiency, magic bonus, damage dice/type, range, properties, notes, and a **2024 Weapon Mastery**. Click **Mastery: <Name> (rules)** inline to expand its effect.
- **Resources**: Click pips directly (for pools ≤ 10), use `-` / `+`, or click the reset arrow. Set recharge to **Short**, **Long**, **Daily**, or **Manual**.
- **Features**: Filter by **All**, **Action**, **Bonus**, **Reaction**, **Passive**, or **Special**.

### How to Cast and Concentrate (**Spells**)
- Pick **INT**, **WIS**, or **CHA** as default casting ability to compute **Save DC** and **Spell Attack**. For multiclass characters, assign a **Source Class** in each spell's details so its attack bonus, save DC, and healing modifier use that class's casting ability.
- Click **Configure Slots** to set max slots for levels 1–9 and Warlock **Pact Magic** (level 1–5), or click **Auto-calculate (2024)** to compute them from your classes.
- Click the dot beside a leveled spell to toggle **Prepared**.
- Click **Concentrate** on a concentration spell to pin it to the top bar. Click **Save** there to roll a CON saving throw, or **×** to drop concentration.
- Tap spell attack, damage, or healing buttons to roll directly. Healing buttons automatically append that spell's casting modifier.

### How to Track Weight, Attunement, and Coins (**Gear**)
- Adjust **CP**, **SP**, **EP**, **GP**, and **PP** directly; total value in **GP** recalculates automatically.
- Carrying capacity equals `STR × 15 lb` and turns crimson when exceeded.
- Toggle **Equipped / Stowed** and **Attune / Attuned** per item. Grimoire warns if you exceed your attunement limit (default **3**).

### How to Attach Compendium Entries (**Library**)
1. Search or filter across **Spells**, **Items**, **Feats**, **Classes**, **Species**, **Backgrounds**, and **Monsters**.
2. Click **Details** to read stats, or click **+ Attach** to copy the entry onto your active character:
   - Spells attach to **Spells**.
   - Items attach to **Gear** (weapons with attack data also add an attack to **Combat**).
   - Feats and traits attach to **Features** on **Combat**.

### How to Import, Export, and Back Up Characters (**Library**)
- **Export**: Click **Export XML** (Fight Club 5e XML) or **Export JSON** (Character Craft 5.5e JSON) to download your active character.
- **Import**: Paste text or click **Upload File** (`.xml`, `.json`, `.txt`). Grimoire auto-detects the format, shows counts and warnings, and waits for **Confirm Import**.
- **Quick test**: Click **Fight Club Hero XML**, **Compendium XML**, **Character Craft JSON**, or **Homebrew JSON** to preview built-in samples before importing.

---

## 3. Reference

### Starter Characters (Level 5)
| Name | Species | Class (Subclass) |
| --- | --- | --- |
| **Aldric Thorne** | Human | Fighter (Battle Master) |
| **Lyra Vaelen** | High Elf | Wizard (Evoker) |
| **Torin Ashveil** | Tiefling | Warlock (Fiend Patron) |

### Built-In Compendium (28 Entries)
Spells: `7` · Items: `5` · Feats: `4` · Classes: `3` · Species: `3` · Backgrounds: `3` · Monsters: `3`.

### D&D 2024 Rules Constants
- **Proficiency Bonus**: `+2` (lvl 1–4), `+3` (5–8), `+4` (9–12), `+5` (13–16), `+6` (17–20).
- **Exhaustion (0–6)**: `-2 × level` to D20 Tests; `-5 × level ft` to Speed.
- **Speed-0 Conditions**: Grappled, Paralyzed, Petrified, Restrained, Unconscious.
- **14 Conditions**: Blinded, Charmed, Deafened, Frightened, Grappled, Incapacitated, Invisible, Paralyzed, Petrified, Poisoned, Prone, Restrained, Stunned, Unconscious.
- **8 Weapon Masteries**: Cleave, Graze, Nick, Push, Sap, Slow, Topple, Vex.
- **2024 Multiclass Spellcasting**: Full casters (`Bard`, `Cleric`, `Druid`, `Sorcerer`, `Wizard`) add full level; half casters (`Paladin`, `Ranger`, `Artificer`) add `ceil(level / 2)` (**rounded up** per 2024 PHB); third casters (`Eldritch Knight`, `Arcane Trickster`) add `floor(level / 3)`. Warlock **Pact Magic** is tracked separately.
- **2024 Long Rest**: Restores HP to max, restores **all** Hit Dice across every pool, refreshes all spell and Pact Magic slots, recharges Short/Long/Daily resources (leaves Manual untouched), clears Temp HP, Death Saves, and Concentration, and lowers Exhaustion by 1.
- **Currency Conversion**: `1 PP = 10 GP`, `1 EP = 0.5 GP`, `1 SP = 0.1 GP`, `1 CP = 0.01 GP`.

### Local Storage
- **IndexedDB**: `grimoire_db` (stores: `characters`, `compendium`, `rollHistory` capped at 60).
- **`localStorage`**: `grimoire_theme`, `grimoire_active_id`, and fallback arrays (`grimoire_fallback_characters`, `grimoire_fallback_compendium`, `grimoire_fallback_history`) if IndexedDB fails.

---

## 4. Explanation

- **Why is there no login or cloud sync?** Grimoire is designed for instant, private tabletop use with zero server dependencies. Clearing browser site data wipes stored sheets, so export JSON backups (which preserve all D&D 2024 fields) regularly.
- **Why does Speed show `0 ft` unexpectedly?** Any Speed-0 condition overrides base speed and exhaustion until cleared on the **Sheet** tab.
- **Why do my D20 rolls subtract `-2` or `-4`?** Exhaustion is active. Lower Exhaustion on **Sheet**, take a **Long Rest**, or toggle `Exh -N Off` in the **Dice Tray**.
- **Why do some imported entries show warnings?** Missing fields (such as max HP) or unrecognized compendium categories fall back to safe defaults so you can inspect and adjust them before confirming.
