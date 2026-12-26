export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export type SkillLevel = 'none' | 'proficient' | 'expertise';

export type SkillKey =
  | 'acrobatics'
  | 'animalHandling'
  | 'arcana'
  | 'athletics'
  | 'deception'
  | 'history'
  | 'insight'
  | 'intimidation'
  | 'investigation'
  | 'medicine'
  | 'nature'
  | 'perception'
  | 'performance'
  | 'persuasion'
  | 'religion'
  | 'sleightOfHand'
  | 'stealth'
  | 'survival';

export type Condition2024 =
  | 'Blinded'
  | 'Charmed'
  | 'Deafened'
  | 'Frightened'
  | 'Grappled'
  | 'Incapacitated'
  | 'Invisible'
  | 'Paralyzed'
  | 'Petrified'
  | 'Poisoned'
  | 'Prone'
  | 'Restrained'
  | 'Stunned'
  | 'Unconscious';

export type WeaponMastery =
  | 'None'
  | 'Cleave'
  | 'Graze'
  | 'Nick'
  | 'Push'
  | 'Sap'
  | 'Slow'
  | 'Topple'
  | 'Vex';

export type RechargeType = 'Short' | 'Long' | 'Daily' | 'Manual';

export type FeatureActionType = 'Action' | 'Bonus' | 'Reaction' | 'Passive' | 'Special';

export type SpellSchool =
  | 'Abjuration'
  | 'Conjuration'
  | 'Divination'
  | 'Enchantment'
  | 'Evocation'
  | 'Illusion'
  | 'Necromancy'
  | 'Transmutation';

export type ItemCategory =
  | 'Weapon'
  | 'Armor'
  | 'Shield'
  | 'Adventuring Gear'
  | 'Magic Item'
  | 'Consumable'
  | 'Tool'
  | 'Treasure'
  | 'Other';

export type CompendiumCategory =
  | 'Spells'
  | 'Items'
  | 'Feats'
  | 'Classes'
  | 'Species'
  | 'Backgrounds'
  | 'Monsters';

export type NavTab = 'sheet' | 'combat' | 'spells' | 'gear' | 'companions' | 'library';

export type RollMode = 'normal' | 'advantage' | 'disadvantage';

export interface AbilityScores {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export interface SavingThrowProficiencies {
  str: boolean;
  dex: boolean;
  con: boolean;
  int: boolean;
  wis: boolean;
  cha: boolean;
}

export interface ArmorClassConfig {
  base: number;
  addDex: boolean;
  dexCap: number | null; // null = uncapped, 2 = medium, 0 = heavy
  bonus: number;
  shield: number;
}

export interface DeathSaves {
  successes: number; // 0..3
  failures: number; // 0..3
}

export interface HitDicePool {
  die: number; // e.g., 6, 8, 10, 12
  current: number;
  max: number;
}

export interface ClassEntry {
  id: string;
  name: string;
  subclass: string;
  level: number;
  hitDie: number; // 6, 8, 10, 12
  spellcastingAbility?: AbilityKey;
}

export interface AttackEntry {
  id: string;
  name: string;
  ability: AbilityKey | 'none';
  proficient: boolean;
  magicBonus: number;
  customToHit?: number | null;
  damageDice: string; // e.g. "1d8"
  damageBonus?: number | null; // if null, auto from ability + magicBonus
  damageType: string;
  range: string;
  properties: string;
  mastery: WeaponMastery;
  notes?: string;
}

export interface ResourceTracker {
  id: string;
  name: string;
  current: number;
  max: number;
  recharge: RechargeType;
  shortRestRecovery?: number; // if set for Short recharge, regain up to this many uses on Short Rest instead of all
  notes?: string;
}

export interface FeatureEntry {
  id: string;
  name: string;
  source: string;
  actionType: FeatureActionType;
  description: string;
}

export interface SpellEntry {
  id: string;
  name: string;
  level: number; // 0 = cantrip, 1..9
  school: SpellSchool;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  prepared: boolean;
  description: string;
  sourceClass?: string;
  attackRoll?: boolean;
  saveAbility?: AbilityKey | '';
  damageFormula?: string; // e.g. "8d6"
  damageType?: string;
  healingFormula?: string;
}

export interface SpellSlotLevel {
  current: number;
  max: number;
}

export interface PactMagicPool {
  level: number; // 1..5
  current: number;
  max: number;
}

export type ContainerWeightRule = 'normal' | 'weightless-contents' | 'stored';

export interface InventoryContainer {
  id: string;
  name: string;
  parentId?: string | null;
  weight: number; // container's own empty weight (lb)
  capacity?: number | null; // optional max contents weight (lb)
  weightRule: ContainerWeightRule;
  collapsed?: boolean;
  notes?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  qty: number;
  weight: number; // lbs per unit
  value: number; // GP per unit
  equipped: boolean;
  requiresAttunement: boolean;
  attuned: boolean;
  containerId?: string | null;
  notes?: string;
}

export interface CoinPurse {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
}

export type CompanionKind =
  | 'Familiar'
  | 'Pet'
  | 'Companion'
  | 'Mount'
  | 'Sidekick'
  | 'Summon';

export type CompanionScalingMode = 'none' | 'beast-land' | 'beast-sky' | 'beast-sea';

export type CompanionActionKind = 'Attack' | 'Action' | 'Bonus' | 'Reaction';

export interface CompanionAction {
  id: string;
  name: string;
  kind: CompanionActionKind;
  toHit?: number | null;
  damageDice?: string;
  damageBonus?: number | null;
  damageType?: string;
  range?: string;
  description: string;
}

export interface Companion {
  id: string;
  name: string;
  kind: CompanionKind;
  creatureType: string;
  size: 'Tiny' | 'Small' | 'Medium' | 'Large' | 'Huge';
  ac: number;
  hp: {
    current: number;
    max: number;
    temp: number;
  };
  speed: string;
  initiativeBonus: number;
  proficiencyBonus: number;
  abilities: AbilityScores;
  saves: SavingThrowProficiencies;
  skills: Partial<Record<SkillKey, SkillLevel>>;
  senses: string;
  languages: string;
  conditions: Condition2024[];
  actions: CompanionAction[];
  traits: string;
  notes: string;
  active: boolean;
  autoHealOnLongRest: boolean;
  scalingMode?: CompanionScalingMode;
  presetId?: string;
}

export interface Character {
  id: string;
  name: string;
  portraitUrl?: string;
  species: string;
  className: string;
  subclass: string;
  classes?: ClassEntry[];
  background: string;
  alignment: string;
  level: number;
  xp: number;
  hp: {
    current: number;
    max: number;
    temp: number;
  };
  hitDice: HitDicePool;
  hitDicePools?: HitDicePool[];
  ac: ArmorClassConfig;
  baseSpeed: number;
  initiativeBonus: number;
  heroicInspiration: boolean;
  heroicInspirationCount?: number; // 0..heroicInspirationMax
  heroicInspirationMax?: number; // 1 (2024 RAW) .. 3 (house rule)
  exhaustion: number; // 0..6
  deathSaves: DeathSaves;
  conditions: Condition2024[];
  abilities: AbilityScores;
  saves: SavingThrowProficiencies;
  skills: Record<SkillKey, SkillLevel>;
  senses: string;
  languages: string;
  proficiencies: string;
  attacks: AttackEntry[];
  resources: ResourceTracker[];
  features: FeatureEntry[];
  spellcasting: {
    ability: AbilityKey;
    slots: Record<number, SpellSlotLevel>; // 1..9
    pactMagic: PactMagicPool;
    concentratingSpellId: string | null;
    spells: SpellEntry[];
  };
  inventory: InventoryItem[];
  containers?: InventoryContainer[];
  attunementLimit: number;
  coins: CoinPurse;
  companions?: Companion[];
  notes: string;
  backstory: string;
  updatedAt: string;
}

export interface CompendiumEntry {
  id: string;
  name: string;
  category: CompendiumCategory;
  subtitle: string;
  summary: string;
  source: string;
  // Optional structured attach payloads
  spellData?: Omit<SpellEntry, 'id'>;
  itemData?: Omit<InventoryItem, 'id'>;
  featureData?: Omit<FeatureEntry, 'id'>;
  attackData?: Omit<AttackEntry, 'id'>;
  companionData?: Omit<Companion, 'id'>;
  stats?: Record<string, string>;
}

export interface DiceTermResult {
  expression: string;
  sign: 1 | -1;
  rolls: number[];
  keptIndices: number[];
  sides: number;
  subtotal: number;
}

export interface DiceRollResult {
  id: string;
  timestamp: string;
  label: string;
  formula: string;
  mode: RollMode;
  total: number;
  terms: DiceTermResult[];
  flatBonus: number;
  exhaustionPenalty: number;
  naturalD20?: number;
  d20Pair?: [number, number];
  isCrit: boolean;
  isFumble: boolean;
  breakdown: string;
}

export type ImportFormat =
  | 'fight-club-character'
  | 'game-master-character'
  | 'fight-club-compendium'
  | 'character-craft-character'
  | 'character-craft-compendium'
  | 'unknown';

export interface ImportPreview {
  format: ImportFormat;
  formatLabel: string;
  characters: Character[];
  compendiumEntries: CompendiumEntry[];
  warnings: string[];
  error?: string;
}
