import type {
  AbilityKey,
  AttackEntry,
  Character,
  CoinPurse,
  Condition2024,
  InventoryItem,
  SkillKey,
  SpellSlotLevel,
  WeaponMastery,
} from '../types/dnd';
import {
  defaultIdGenerator,
  systemClock,
  type Clock,
  type IdGenerator,
} from './ports';

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 20;
export const MIN_EXHAUSTION = 0;
export const MAX_EXHAUSTION = 6;
export const EXHAUSTION_D20_PENALTY_PER_LEVEL = 2;
export const EXHAUSTION_SPEED_PENALTY_PER_LEVEL = 5;
export const BASE_SPELL_DC = 8;
export const PASSIVE_BASE = 10;
export const CARRY_CAPACITY_MULTIPLIER = 15;
export const DEFAULT_ATTUNEMENT_LIMIT = 3;
export const MIN_SPELL_SLOT_LEVEL = 1;
export const MAX_SPELL_SLOT_LEVEL = 9;
export const DEFAULT_BASE_SPEED = 30;
export const DEFAULT_HIT_DIE = 10;
export const DEFAULT_HP = 10;
export const DEFAULT_ABILITY_SCORE = 10;
export const MIN_HEROIC_INSPIRATION_MAX = 1;
export const MAX_HEROIC_INSPIRATION_MAX = 3;

export const COIN_TO_GOLD_RATES: Record<keyof CoinPurse, number> = {
  cp: 0.01,
  sp: 0.1,
  ep: 0.5,
  gp: 1,
  pp: 10,
};

export const ABILITIES: { key: AbilityKey; label: string; short: string }[] = [
  { key: 'str', label: 'Strength', short: 'STR' },
  { key: 'dex', label: 'Dexterity', short: 'DEX' },
  { key: 'con', label: 'Constitution', short: 'CON' },
  { key: 'int', label: 'Intelligence', short: 'INT' },
  { key: 'wis', label: 'Wisdom', short: 'WIS' },
  { key: 'cha', label: 'Charisma', short: 'CHA' },
];

export const SKILLS: { key: SkillKey; label: string; ability: AbilityKey }[] = [
  { key: 'acrobatics', label: 'Acrobatics', ability: 'dex' },
  { key: 'animalHandling', label: 'Animal Handling', ability: 'wis' },
  { key: 'arcana', label: 'Arcana', ability: 'int' },
  { key: 'athletics', label: 'Athletics', ability: 'str' },
  { key: 'deception', label: 'Deception', ability: 'cha' },
  { key: 'history', label: 'History', ability: 'int' },
  { key: 'insight', label: 'Insight', ability: 'wis' },
  { key: 'intimidation', label: 'Intimidation', ability: 'cha' },
  { key: 'investigation', label: 'Investigation', ability: 'int' },
  { key: 'medicine', label: 'Medicine', ability: 'wis' },
  { key: 'nature', label: 'Nature', ability: 'int' },
  { key: 'perception', label: 'Perception', ability: 'wis' },
  { key: 'performance', label: 'Performance', ability: 'cha' },
  { key: 'persuasion', label: 'Persuasion', ability: 'cha' },
  { key: 'religion', label: 'Religion', ability: 'int' },
  { key: 'sleightOfHand', label: 'Sleight of Hand', ability: 'dex' },
  { key: 'stealth', label: 'Stealth', ability: 'dex' },
  { key: 'survival', label: 'Survival', ability: 'wis' },
];

export const SPEED_ZERO_CONDITIONS: Condition2024[] = [
  'Grappled',
  'Paralyzed',
  'Petrified',
  'Restrained',
  'Unconscious',
];

export const CONDITIONS_2024: {
  name: Condition2024;
  summary: string;
  setsSpeedZero?: boolean;
}[] = [
  {
    name: 'Blinded',
    summary: 'Auto-fail sight checks; attacks have Disadvantage; attacks against you have Advantage.',
  },
  {
    name: 'Charmed',
    summary: 'Cannot attack or target charmer harmfully; charmer has Advantage on social checks vs you.',
  },
  {
    name: 'Deafened',
    summary: 'Auto-fail ability checks that require hearing.',
  },
  {
    name: 'Frightened',
    summary: 'Disadvantage on checks & attacks while source is in sight; cannot willingly move closer.',
  },
  {
    name: 'Grappled',
    summary: 'Speed becomes 0 and can’t increase; Disadvantage on attacks against targets other than grappler.',
    setsSpeedZero: true,
  },
  {
    name: 'Incapacitated',
    summary: 'No Actions, Bonus Actions, or Reactions; can’t speak; Concentration ends; Disadvantage on Initiative.',
  },
  {
    name: 'Invisible',
    summary: 'Advantage on Initiative & attacks; attacks against you have Disadvantage; concealed.',
  },
  {
    name: 'Paralyzed',
    summary: 'Incapacitated; Speed 0; auto-fail STR/DEX saves; melee hits within 5 ft are critical hits.',
    setsSpeedZero: true,
  },
  {
    name: 'Petrified',
    summary: 'Transformed to stone; Incapacitated; Speed 0; Resistance to all damage; immune to Poison.',
    setsSpeedZero: true,
  },
  {
    name: 'Poisoned',
    summary: 'Disadvantage on attack rolls and ability checks.',
  },
  {
    name: 'Prone',
    summary: 'Only crawl or spend half speed to stand (can’t stand if Speed 0); Disadvantage on attacks; melee vs you has Advantage, ranged (>5 ft) has Disadvantage.',
  },
  {
    name: 'Restrained',
    summary: 'Speed 0; Disadvantage on attacks & DEX saves; attacks against you have Advantage.',
    setsSpeedZero: true,
  },
  {
    name: 'Stunned',
    summary: 'Incapacitated; auto-fail STR/DEX saves; attacks against you have Advantage.',
  },
  {
    name: 'Unconscious',
    summary: 'Incapacitated; Speed 0; drop items & fall Prone; auto-fail STR/DEX saves; hits within 5 ft crit.',
    setsSpeedZero: true,
  },
];

export const WEAPON_MASTERIES: Record<WeaponMastery, string> = {
  None: 'No active weapon mastery property.',
  Cleave: 'Once per turn on a hit, make a melee attack against a second creature within 5 ft that is also within your reach (no ability mod to damage unless negative).',
  Graze: 'Once per turn if your attack roll misses, deal damage of the weapon’s type equal to the ability modifier used to make the attack.',
  Nick: 'Make the extra attack of the Light property as part of the Attack action instead of a Bonus Action (once per turn).',
  Push: 'On a hit, push a Large or smaller creature up to 10 ft straight away from you.',
  Sap: 'On a hit, the target has Disadvantage on its next attack roll before the start of your next turn.',
  Slow: 'On a hit that deals damage, reduce the target’s Speed by 10 ft until the start of your next turn (doesn’t stack).',
  Topple: 'On a hit, target makes a CON save (DC 8 + Prof + ability mod) or falls Prone.',
  Vex: 'On a hit that deals damage, gain Advantage on your next attack roll against that creature before end of next turn.',
};

export const SPELL_SCHOOLS = [
  'Abjuration',
  'Conjuration',
  'Divination',
  'Enchantment',
  'Evocation',
  'Illusion',
  'Necromancy',
  'Transmutation',
] as const;

export const ITEM_CATEGORIES = [
  'Weapon',
  'Armor',
  'Shield',
  'Adventuring Gear',
  'Magic Item',
  'Consumable',
  'Tool',
  'Treasure',
  'Other',
] as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clampLevel(level: number): number {
  return clamp(Math.floor(level || MIN_LEVEL), MIN_LEVEL, MAX_LEVEL);
}

export function clampExhaustion(exhaustion: number): number {
  return clamp(Math.floor(exhaustion || MIN_EXHAUSTION), MIN_EXHAUSTION, MAX_EXHAUSTION);
}

export function getHeroicInspirationMax(
  character: Pick<Character, 'heroicInspirationMax'>
): number {
  const raw = character.heroicInspirationMax;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return MIN_HEROIC_INSPIRATION_MAX;
  }
  return clamp(Math.floor(raw), MIN_HEROIC_INSPIRATION_MAX, MAX_HEROIC_INSPIRATION_MAX);
}

export function getHeroicInspirationCount(
  character: Pick<Character, 'heroicInspiration' | 'heroicInspirationCount' | 'heroicInspirationMax'>
): number {
  const max = getHeroicInspirationMax(character);
  if (typeof character.heroicInspirationCount === 'number' && Number.isFinite(character.heroicInspirationCount)) {
    return clamp(Math.floor(character.heroicInspirationCount), 0, max);
  }
  return character.heroicInspiration ? 1 : 0;
}

export function setHeroicInspirationCount(
  character: Character,
  nextCount: number,
  clock: Clock = systemClock
): Character {
  const max = getHeroicInspirationMax(character);
  const count = clamp(Math.floor(nextCount || 0), 0, max);
  return {
    ...character,
    heroicInspiration: count > 0,
    heroicInspirationCount: count,
    heroicInspirationMax: max,
    updatedAt: clock.isoNow(),
  };
}

export function setHeroicInspirationMax(
  character: Character,
  nextMax: number,
  clock: Clock = systemClock
): Character {
  const max = clamp(
    Math.floor(nextMax || MIN_HEROIC_INSPIRATION_MAX),
    MIN_HEROIC_INSPIRATION_MAX,
    MAX_HEROIC_INSPIRATION_MAX
  );
  const count = clamp(getHeroicInspirationCount(character), 0, max);
  return {
    ...character,
    heroicInspiration: count > 0,
    heroicInspirationCount: count,
    heroicInspirationMax: max,
    updatedAt: clock.isoNow(),
  };
}

export function gainHeroicInspiration(
  character: Character,
  amount = 1,
  clock: Clock = systemClock
): Character {
  const delta = Math.max(0, Math.floor(amount));
  if (delta === 0) return character;
  return setHeroicInspirationCount(character, getHeroicInspirationCount(character) + delta, clock);
}

export function spendHeroicInspiration(
  character: Character,
  clock: Clock = systemClock
): Character {
  const current = getHeroicInspirationCount(character);
  if (current <= 0) return character;
  return setHeroicInspirationCount(character, current - 1, clock);
}

export function isHumanSpecies(speciesName: string): boolean {
  return /\bhuman\b/i.test(speciesName);
}

export function createEmptySpellSlots(): Record<number, SpellSlotLevel> {
  const slots: Record<number, SpellSlotLevel> = {};
  for (let lvl = MIN_SPELL_SLOT_LEVEL; lvl <= MAX_SPELL_SLOT_LEVEL; lvl++) {
    slots[lvl] = { current: 0, max: 0 };
  }
  return slots;
}

function resetSpellSlots(
  currentSlots: Record<number, SpellSlotLevel>
): Record<number, SpellSlotLevel> {
  const nextSlots: Record<number, SpellSlotLevel> = {};
  for (let lvl = MIN_SPELL_SLOT_LEVEL; lvl <= MAX_SPELL_SLOT_LEVEL; lvl++) {
    const slot = currentSlots[lvl] ?? { current: 0, max: 0 };
    nextSlots[lvl] = { current: slot.max, max: slot.max };
  }
  return nextSlots;
}

/** D&D 2024 Proficiency Bonus: scales from +2 (lvl 1-4) to +6 (lvl 17-20). */
export function getProficiencyBonus(level: number): number {
  return Math.ceil(clampLevel(level) / 4) + 1;
}

export function getAbilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatMod(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

/** D&D 2024 Exhaustion: -2 per level to all D20 Tests. */
export function getExhaustionD20Penalty(exhaustion: number): number {
  const level = clampExhaustion(exhaustion);
  return level === 0 ? 0 : -EXHAUSTION_D20_PENALTY_PER_LEVEL * level;
}

/** D&D 2024 Exhaustion: -5 ft per level to Speed. */
export function getExhaustionSpeedPenalty(exhaustion: number): number {
  return EXHAUSTION_SPEED_PENALTY_PER_LEVEL * clampExhaustion(exhaustion);
}

export function hasSpeedZeroCondition(conditions: Condition2024[]): Condition2024[] {
  return conditions.filter((c) => SPEED_ZERO_CONDITIONS.includes(c));
}

export function getEffectiveSpeed(character: Character): {
  speed: number;
  zeroReasons: Condition2024[];
  exhaustionPenalty: number;
} {
  const zeroReasons = hasSpeedZeroCondition(character.conditions);
  const exhaustionPenalty = getExhaustionSpeedPenalty(character.exhaustion);
  if (zeroReasons.length > 0) {
    return { speed: 0, zeroReasons, exhaustionPenalty };
  }
  return {
    speed: Math.max(0, character.baseSpeed - exhaustionPenalty),
    zeroReasons: [],
    exhaustionPenalty,
  };
}

export function getArmorClass(character: Character): {
  total: number;
  dexPart: number;
  base: number;
  bonus: number;
  shield: number;
} {
  const dexMod = getAbilityMod(character.abilities.dex);
  const dexPart = character.ac.addDex
    ? character.ac.dexCap !== null
      ? Math.min(dexMod, character.ac.dexCap)
      : dexMod
    : 0;
  return {
    total: character.ac.base + dexPart + character.ac.bonus + character.ac.shield,
    dexPart,
    base: character.ac.base,
    bonus: character.ac.bonus,
    shield: character.ac.shield,
  };
}

export function getInitiativeBonus(character: Character): number {
  return getAbilityMod(character.abilities.dex) + (character.initiativeBonus || 0);
}

export function getSaveBonus(character: Character, ability: AbilityKey): number {
  const mod = getAbilityMod(character.abilities[ability]);
  const prof = character.saves[ability] ? getProficiencyBonus(character.level) : 0;
  return mod + prof;
}

export function getSkillBonus(character: Character, skillKey: SkillKey): number {
  const skillMeta = SKILLS.find((s) => s.key === skillKey);
  if (!skillMeta) return 0;
  const mod = getAbilityMod(character.abilities[skillMeta.ability]);
  const pb = getProficiencyBonus(character.level);
  const level = character.skills[skillKey] ?? 'none';
  if (level === 'proficient') return mod + pb;
  if (level === 'expertise') return mod + pb * 2;
  return mod;
}

export function getPassiveScore(character: Character, skillKey: SkillKey): number {
  return PASSIVE_BASE + getSkillBonus(character, skillKey);
}

export function getAttackToHit(character: Character, attack: AttackEntry): number {
  if (attack.customToHit !== undefined && attack.customToHit !== null) {
    return attack.customToHit;
  }
  const abMod = attack.ability === 'none' ? 0 : getAbilityMod(character.abilities[attack.ability]);
  const prof = attack.proficient ? getProficiencyBonus(character.level) : 0;
  return abMod + prof + (attack.magicBonus || 0);
}

export function getAttackDamageBonus(character: Character, attack: AttackEntry): number {
  if (attack.damageBonus !== undefined && attack.damageBonus !== null) {
    return attack.damageBonus;
  }
  const abMod = attack.ability === 'none' ? 0 : getAbilityMod(character.abilities[attack.ability]);
  return abMod + (attack.magicBonus || 0);
}

export function getSpellSaveDC(character: Character): number {
  return (
    BASE_SPELL_DC +
    getProficiencyBonus(character.level) +
    getAbilityMod(character.abilities[character.spellcasting.ability])
  );
}

export function getSpellAttackBonus(character: Character): number {
  return (
    getProficiencyBonus(character.level) +
    getAbilityMod(character.abilities[character.spellcasting.ability])
  );
}

export function getCarryingCapacity(strScore: number): number {
  return Math.max(0, strScore) * CARRY_CAPACITY_MULTIPLIER;
}

export function getTotalWeight(items: InventoryItem[]): number {
  return items.reduce((sum, item) => sum + item.qty * item.weight, 0);
}

export function getTotalGold(coins: CoinPurse): number {
  const total =
    coins.cp * COIN_TO_GOLD_RATES.cp +
    coins.sp * COIN_TO_GOLD_RATES.sp +
    coins.ep * COIN_TO_GOLD_RATES.ep +
    coins.gp * COIN_TO_GOLD_RATES.gp +
    coins.pp * COIN_TO_GOLD_RATES.pp;
  return Math.round(total * 100) / 100;
}

export function getAttunedCount(items: InventoryItem[]): number {
  return items.filter((item) => item.attuned).length;
}

export function applyDamage(
  character: Character,
  amount: number,
  clock: Clock = systemClock
): Character {
  const dmg = Math.max(0, Math.floor(amount));
  if (dmg === 0) return character;
  const absorbed = Math.min(character.hp.temp, dmg);
  const remaining = dmg - absorbed;
  return {
    ...character,
    hp: {
      ...character.hp,
      current: Math.max(0, character.hp.current - remaining),
      temp: character.hp.temp - absorbed,
    },
    updatedAt: clock.isoNow(),
  };
}

export function applyHealing(
  character: Character,
  amount: number,
  clock: Clock = systemClock
): Character {
  const heal = Math.max(0, Math.floor(amount));
  if (heal === 0) return character;
  const nextHp = Math.min(character.hp.max, character.hp.current + heal);
  return {
    ...character,
    hp: { ...character.hp, current: nextHp },
    deathSaves: nextHp > 0 ? { successes: 0, failures: 0 } : character.deathSaves,
    updatedAt: clock.isoNow(),
  };
}

export function applyShortRest(
  character: Character,
  hitDiceSpent: number,
  healedTotal: number,
  clock: Clock = systemClock,
  spentByDie?: Record<number, number>
): Character {
  let nextHitDice = character.hitDice;
  let nextPools = character.hitDicePools;

  if (spentByDie && character.hitDicePools && character.hitDicePools.length > 0) {
    nextPools = character.hitDicePools.map((pool) => {
      const spend = clamp(spentByDie[pool.die] ?? 0, 0, pool.current);
      return { ...pool, current: pool.current - spend };
    });
    nextHitDice = nextPools[0];
  } else {
    const spent = clamp(hitDiceSpent, 0, character.hitDice.current);
    nextHitDice = {
      ...character.hitDice,
      current: character.hitDice.current - spent,
    };
    if (character.hitDicePools && character.hitDicePools.length > 0) {
      nextPools = character.hitDicePools.map((pool, idx) =>
        idx === 0 ? { ...pool, current: clamp(pool.current - spent, 0, pool.max) } : pool
      );
      nextHitDice = nextPools[0];
    }
  }

  const nextHp = Math.min(character.hp.max, character.hp.current + Math.max(0, healedTotal));
  return {
    ...character,
    hp: { ...character.hp, current: nextHp },
    hitDice: nextHitDice,
    hitDicePools: nextPools,
    deathSaves: nextHp > 0 ? { successes: 0, failures: 0 } : character.deathSaves,
    resources: character.resources.map((r) => {
      if (r.recharge !== 'Short') return r;
      if (r.shortRestRecovery !== undefined) {
        const gain = Math.max(0, Math.floor(r.shortRestRecovery));
        return { ...r, current: Math.min(r.max, r.current + gain) };
      }
      return { ...r, current: r.max };
    }),
    spellcasting: {
      ...character.spellcasting,
      pactMagic: {
        ...character.spellcasting.pactMagic,
        current: character.spellcasting.pactMagic.max,
      },
    },
    updatedAt: clock.isoNow(),
  };
}

/**
 * D&D 2024 Long Rest rules:
 * - Requires at least 1 HP to start/gain the benefit of a Long Rest.
 * - Restores all HP and ALL Hit Dice across all pools (2024 PHB update).
 * - Restores all spell slots and Pact Magic slots.
 * - Restores Short, Long, and Daily resources.
 * - Clears Temp HP, Death Saves, and Concentration.
 * - Lowers Exhaustion by 1.
 */
export function applyLongRest(
  character: Character,
  clock: Clock = systemClock
): Character {
  if (character.hp.current <= 0) {
    return character;
  }
  const restoredPools = character.hitDicePools?.map((p) => ({ ...p, current: p.max }));
  const inspMax = getHeroicInspirationMax(character);
  const baseInspCount = getHeroicInspirationCount(character);
  const nextInspCount = isHumanSpecies(character.species)
    ? Math.min(inspMax, baseInspCount + 1)
    : baseInspCount;
  return {
    ...character,
    hp: {
      current: character.hp.max,
      max: character.hp.max,
      temp: 0,
    },
    hitDice: restoredPools?.[0] ?? {
      ...character.hitDice,
      current: character.hitDice.max,
    },
    hitDicePools: restoredPools,
    deathSaves: { successes: 0, failures: 0 },
    heroicInspiration: nextInspCount > 0,
    heroicInspirationCount: nextInspCount,
    heroicInspirationMax: inspMax,
    exhaustion: Math.max(MIN_EXHAUSTION, character.exhaustion - 1),
    resources: character.resources.map((r) =>
      r.recharge === 'Short' || r.recharge === 'Long' || r.recharge === 'Daily'
        ? { ...r, current: r.max }
        : r
    ),
    spellcasting: {
      ...character.spellcasting,
      slots: resetSpellSlots(character.spellcasting.slots),
      pactMagic: {
        ...character.spellcasting.pactMagic,
        current: character.spellcasting.pactMagic.max,
      },
      concentratingSpellId: null,
    },
    updatedAt: clock.isoNow(),
  };
}

function createDefaultSkills(): Character['skills'] {
  return SKILLS.reduce((acc, s) => {
    acc[s.key] = 'none';
    return acc;
  }, {} as Character['skills']);
}

export function createEmptyCharacter(
  overrides?: Partial<Character>,
  deps?: { clock?: Clock; idGenerator?: IdGenerator }
): Character {
  const clock = deps?.clock ?? systemClock;
  const idGenerator = deps?.idGenerator ?? defaultIdGenerator;

  const base: Character = {
    id: idGenerator.next('char'),
    name: 'Unnamed Adventurer',
    species: 'Human',
    className: 'Fighter',
    subclass: '',
    background: 'Wayfarer',
    alignment: 'Neutral',
    level: MIN_LEVEL,
    xp: 0,
    hp: { current: DEFAULT_HP, max: DEFAULT_HP, temp: 0 },
    hitDice: { die: DEFAULT_HIT_DIE, current: MIN_LEVEL, max: MIN_LEVEL },
    ac: { base: DEFAULT_ABILITY_SCORE, addDex: true, dexCap: null, bonus: 0, shield: 0 },
    baseSpeed: DEFAULT_BASE_SPEED,
    initiativeBonus: 0,
    heroicInspiration: false,
    heroicInspirationCount: 0,
    heroicInspirationMax: MIN_HEROIC_INSPIRATION_MAX,
    exhaustion: MIN_EXHAUSTION,
    deathSaves: { successes: 0, failures: 0 },
    conditions: [],
    abilities: {
      str: DEFAULT_ABILITY_SCORE,
      dex: DEFAULT_ABILITY_SCORE,
      con: DEFAULT_ABILITY_SCORE,
      int: DEFAULT_ABILITY_SCORE,
      wis: DEFAULT_ABILITY_SCORE,
      cha: DEFAULT_ABILITY_SCORE,
    },
    saves: { str: false, dex: false, con: false, int: false, wis: false, cha: false },
    skills: createDefaultSkills(),
    senses: `Passive Perception ${PASSIVE_BASE}`,
    languages: 'Common',
    proficiencies: '',
    attacks: [],
    resources: [],
    features: [],
    spellcasting: {
      ability: 'int',
      slots: createEmptySpellSlots(),
      pactMagic: { level: 1, current: 0, max: 0 },
      concentratingSpellId: null,
      spells: [],
    },
    inventory: [],
    attunementLimit: DEFAULT_ATTUNEMENT_LIMIT,
    coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    notes: '',
    backstory: '',
    updatedAt: clock.isoNow(),
    ...overrides,
  };

  const inspMax = getHeroicInspirationMax({
    heroicInspirationMax: overrides?.heroicInspirationMax ?? MIN_HEROIC_INSPIRATION_MAX,
  });
  const inspCount =
    overrides?.heroicInspirationCount !== undefined
      ? clamp(Math.floor(overrides.heroicInspirationCount), 0, inspMax)
      : overrides?.heroicInspiration
        ? 1
        : 0;
  base.heroicInspirationMax = inspMax;
  base.heroicInspirationCount = inspCount;
  base.heroicInspiration = inspCount > 0;
  return base;
}

const SAFE_RASTER_DATA_URL_RE =
  /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/;

/** Allows root-relative paths, http(s) URLs, or strict raster base64 data URLs for character portraits. */
export function isSafeImageUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (SAFE_RASTER_DATA_URL_RE.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function uid(prefix = 'id'): string {
  return defaultIdGenerator.next(prefix);
}
