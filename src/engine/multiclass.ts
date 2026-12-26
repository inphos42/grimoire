import type {
  AbilityKey,
  AbilityScores,
  Character,
  ClassEntry,
  HitDicePool,
  PactMagicPool,
  SpellEntry,
  SpellSlotLevel,
} from '../types/dnd';
import {
  BASE_SPELL_DC,
  clamp,
  clampLevel,
  createEmptySpellSlots,
  getAbilityMod,
  getHeroicInspirationCount,
  getHeroicInspirationMax,
  getProficiencyBonus,
  MAX_SPELL_SLOT_LEVEL,
  MIN_SPELL_SLOT_LEVEL,
  uid,
} from './rules';

export type CasterTier = 'full' | 'half' | 'third' | 'pact' | 'none';

export interface ClassRule2024 {
  name: string;
  hitDie: number;
  casterTier: CasterTier;
  spellcastingAbility?: AbilityKey;
  prerequisiteLabel: string;
  meetsPrerequisite: (abilities: AbilityScores) => boolean;
}

export const CLASS_RULES_2024: Record<string, ClassRule2024> = {
  Barbarian: {
    name: 'Barbarian',
    hitDie: 12,
    casterTier: 'none',
    prerequisiteLabel: 'STR 13',
    meetsPrerequisite: (a) => a.str >= 13,
  },
  Bard: {
    name: 'Bard',
    hitDie: 8,
    casterTier: 'full',
    spellcastingAbility: 'cha',
    prerequisiteLabel: 'CHA 13',
    meetsPrerequisite: (a) => a.cha >= 13,
  },
  Cleric: {
    name: 'Cleric',
    hitDie: 8,
    casterTier: 'full',
    spellcastingAbility: 'wis',
    prerequisiteLabel: 'WIS 13',
    meetsPrerequisite: (a) => a.wis >= 13,
  },
  Druid: {
    name: 'Druid',
    hitDie: 8,
    casterTier: 'full',
    spellcastingAbility: 'wis',
    prerequisiteLabel: 'WIS 13',
    meetsPrerequisite: (a) => a.wis >= 13,
  },
  Fighter: {
    name: 'Fighter',
    hitDie: 10,
    casterTier: 'none',
    prerequisiteLabel: 'STR 13 or DEX 13',
    meetsPrerequisite: (a) => a.str >= 13 || a.dex >= 13,
  },
  Monk: {
    name: 'Monk',
    hitDie: 8,
    casterTier: 'none',
    prerequisiteLabel: 'DEX 13 & WIS 13',
    meetsPrerequisite: (a) => a.dex >= 13 && a.wis >= 13,
  },
  Paladin: {
    name: 'Paladin',
    hitDie: 10,
    casterTier: 'half',
    spellcastingAbility: 'cha',
    prerequisiteLabel: 'STR 13 & CHA 13',
    meetsPrerequisite: (a) => a.str >= 13 && a.cha >= 13,
  },
  Ranger: {
    name: 'Ranger',
    hitDie: 10,
    casterTier: 'half',
    spellcastingAbility: 'wis',
    prerequisiteLabel: 'DEX 13 & WIS 13',
    meetsPrerequisite: (a) => a.dex >= 13 && a.wis >= 13,
  },
  Rogue: {
    name: 'Rogue',
    hitDie: 8,
    casterTier: 'none',
    prerequisiteLabel: 'DEX 13',
    meetsPrerequisite: (a) => a.dex >= 13,
  },
  Sorcerer: {
    name: 'Sorcerer',
    hitDie: 6,
    casterTier: 'full',
    spellcastingAbility: 'cha',
    prerequisiteLabel: 'CHA 13',
    meetsPrerequisite: (a) => a.cha >= 13,
  },
  Warlock: {
    name: 'Warlock',
    hitDie: 8,
    casterTier: 'pact',
    spellcastingAbility: 'cha',
    prerequisiteLabel: 'CHA 13',
    meetsPrerequisite: (a) => a.cha >= 13,
  },
  Wizard: {
    name: 'Wizard',
    hitDie: 6,
    casterTier: 'full',
    spellcastingAbility: 'int',
    prerequisiteLabel: 'INT 13',
    meetsPrerequisite: (a) => a.int >= 13,
  },
  Artificer: {
    name: 'Artificer',
    hitDie: 8,
    casterTier: 'half',
    spellcastingAbility: 'int',
    prerequisiteLabel: 'INT 13',
    meetsPrerequisite: (a) => a.int >= 13,
  },
};

export const CORE_CLASS_NAMES = Object.keys(CLASS_RULES_2024);

/** 2024 PHB Multiclass Spellcaster Spell Slots per effective caster level (1–20). */
export const MULTICLASS_SPELL_SLOTS_TABLE: Record<number, number[]> = {
  1: [2],
  2: [3],
  3: [4, 2],
  4: [4, 3],
  5: [4, 3, 2],
  6: [4, 3, 3],
  7: [4, 3, 3, 1],
  8: [4, 3, 3, 2],
  9: [4, 3, 3, 3, 1],
  10: [4, 3, 3, 3, 2],
  11: [4, 3, 3, 3, 2, 1],
  12: [4, 3, 3, 3, 2, 1],
  13: [4, 3, 3, 3, 2, 1, 1],
  14: [4, 3, 3, 3, 2, 1, 1],
  15: [4, 3, 3, 3, 2, 1, 1, 1],
  16: [4, 3, 3, 3, 2, 1, 1, 1],
  17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
  18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
  19: [4, 3, 3, 3, 3, 2, 1, 1, 1],
  20: [4, 3, 3, 3, 3, 2, 2, 1, 1],
};

const THIRD_CASTER_SUBCLASSES = ['eldritch knight', 'arcane trickster'];

export function lookupClassRule(className: string): ClassRule2024 | undefined {
  const norm = className.trim().toLowerCase();
  return Object.values(CLASS_RULES_2024).find((r) => r.name.toLowerCase() === norm);
}

export function getClassCasterTier(entry: Pick<ClassEntry, 'name' | 'subclass'>): CasterTier {
  const subclass = entry.subclass.trim().toLowerCase();
  if (THIRD_CASTER_SUBCLASSES.some((sc) => subclass.includes(sc))) {
    return 'third';
  }
  return lookupClassRule(entry.name)?.casterTier ?? 'none';
}

export function getDefaultSpellcastingAbility(
  entry: Pick<ClassEntry, 'name' | 'subclass' | 'spellcastingAbility'>
): AbilityKey | undefined {
  if (entry.spellcastingAbility) return entry.spellcastingAbility;
  const subclass = entry.subclass.trim().toLowerCase();
  if (THIRD_CASTER_SUBCLASSES.some((sc) => subclass.includes(sc))) {
    return 'int';
  }
  return lookupClassRule(entry.name)?.spellcastingAbility;
}

export function getTotalClassLevel(classes: ClassEntry[]): number {
  const sum = classes.reduce((acc, c) => acc + Math.max(0, Math.floor(c.level || 0)), 0);
  return clampLevel(sum || 1);
}

/**
 * D&D 2024 PHB Effective Caster Level:
 * - Full casters (Bard, Cleric, Druid, Sorcerer, Wizard): full level
 * - Half casters (Paladin, Ranger, Artificer): half level, ROUNDED UP (2024 PHB rule)
 * - Third casters (Eldritch Knight, Arcane Trickster):
 *   - Single-class (level 3+): level / 3, ROUNDED UP (2024 PHB class table)
 *   - Multiclass: level / 3, rounded down
 * - Pact Magic (Warlock): excluded (tracked separately)
 */
export function getEffectiveCasterLevel(classes: ClassEntry[]): number {
  const isSingleClass = classes.filter((c) => Math.max(0, Math.floor(c.level || 0)) > 0).length === 1;
  let total = 0;
  for (const entry of classes) {
    const lvl = Math.max(0, Math.floor(entry.level || 0));
    if (lvl === 0) continue;
    const tier = getClassCasterTier(entry);
    if (tier === 'full') total += lvl;
    else if (tier === 'half') total += Math.ceil(lvl / 2);
    else if (tier === 'third') {
      total += isSingleClass ? (lvl >= 3 ? Math.ceil(lvl / 3) : 0) : Math.floor(lvl / 3);
    }
  }
  return clamp(total, 0, 20);
}

export function getWarlockLevel(classes: ClassEntry[]): number {
  return classes
    .filter((c) => getClassCasterTier(c) === 'pact')
    .reduce((sum, c) => sum + Math.max(0, Math.floor(c.level || 0)), 0);
}

export function getWarlockPactMagic(warlockLevel: number): { level: number; max: number } {
  const lvl = clamp(Math.floor(warlockLevel || 0), 0, 20);
  if (lvl === 0) return { level: 1, max: 0 };
  const slotLevel = lvl >= 9 ? 5 : Math.ceil(lvl / 2);
  const max = lvl === 1 ? 1 : lvl >= 17 ? 4 : lvl >= 11 ? 3 : 2;
  return { level: slotLevel, max };
}

export function computeMulticlassSpellSlots(
  classes: ClassEntry[],
  existingSlots?: Record<number, SpellSlotLevel>
): Record<number, SpellSlotLevel> {
  const next = createEmptySpellSlots();
  const effectiveLevel = getEffectiveCasterLevel(classes);
  const row = MULTICLASS_SPELL_SLOTS_TABLE[effectiveLevel] ?? [];

  for (let lvl = MIN_SPELL_SLOT_LEVEL; lvl <= MAX_SPELL_SLOT_LEVEL; lvl++) {
    const max = row[lvl - 1] ?? 0;
    const prev = existingSlots?.[lvl];
    const current = prev
      ? clamp(prev.current + Math.max(0, max - prev.max), 0, max)
      : max;
    next[lvl] = { current, max };
  }
  return next;
}

export function computeMulticlassPactMagic(
  classes: ClassEntry[],
  existingPact?: PactMagicPool
): PactMagicPool {
  const { level, max } = getWarlockPactMagic(getWarlockLevel(classes));
  if (max === 0) return { level: 1, current: 0, max: 0 };
  const prevCurrent = existingPact?.current ?? max;
  const prevMax = existingPact?.max ?? max;
  return {
    level,
    max,
    current: clamp(prevCurrent + Math.max(0, max - prevMax), 0, max),
  };
}

/** Combines Hit Dice from all classes grouped by die size (descending). */
export function computeHitDicePools(
  classes: ClassEntry[],
  existingPools?: HitDicePool[]
): HitDicePool[] {
  const maxByDie = new Map<number, number>();
  for (const entry of classes) {
    const die = entry.hitDie || lookupClassRule(entry.name)?.hitDie || 8;
    const lvl = Math.max(1, Math.floor(entry.level || 1));
    maxByDie.set(die, (maxByDie.get(die) ?? 0) + lvl);
  }

  const prevByDie = new Map<number, HitDicePool>();
  for (const pool of existingPools ?? []) {
    prevByDie.set(pool.die, pool);
  }

  return Array.from(maxByDie.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([die, max]) => {
      const prev = prevByDie.get(die);
      if (!prev) return { die, current: max, max };
      const delta = Math.max(0, max - prev.max);
      return {
        die,
        max,
        current: clamp(prev.current + delta, 0, max),
      };
    });
}

/** Checks 2024 PHB multiclassing prerequisites (only enforced when character has 2+ classes). */
export function checkMulticlassPrerequisites(
  classes: ClassEntry[],
  abilities: AbilityScores
): string[] {
  if (classes.length <= 1) return [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  for (const entry of classes) {
    const rule = lookupClassRule(entry.name);
    if (!rule || seen.has(rule.name)) continue;
    seen.add(rule.name);
    if (!rule.meetsPrerequisite(abilities)) {
      warnings.push(`${rule.name}: requires ${rule.prerequisiteLabel} to multiclass.`);
    }
  }
  return warnings;
}

export function getCharacterClasses(character: Character): ClassEntry[] {
  if (character.classes && character.classes.length > 0) {
    return character.classes;
  }
  return [
    {
      id: `cls-legacy-${character.id}`,
      name: character.className || 'Fighter',
      subclass: character.subclass || '',
      level: clampLevel(character.level || 1),
      hitDie: character.hitDice?.die || lookupClassRule(character.className)?.hitDie || 8,
      spellcastingAbility: character.spellcasting?.ability,
    },
  ];
}

export function getCharacterHitDicePools(character: Character): HitDicePool[] {
  if (character.hitDicePools && character.hitDicePools.length > 0) {
    return character.hitDicePools;
  }
  return [character.hitDice];
}

export function formatClassesSummary(classes: ClassEntry[]): string {
  return classes
    .map((c) => `${c.name} ${c.level}${c.subclass ? ` (${c.subclass})` : ''}`)
    .join(' / ');
}

export function formatHitDiceSummary(pools: HitDicePool[]): string {
  return pools.map((p) => `${p.current}/${p.max} d${p.die}`).join(' · ');
}

export function getSpellcastingAbilityForSpell(
  character: Character,
  spell: Pick<SpellEntry, 'sourceClass'>
): AbilityKey {
  if (spell.sourceClass) {
    const classes = getCharacterClasses(character);
    const match = classes.find(
      (c) => c.name.trim().toLowerCase() === spell.sourceClass!.trim().toLowerCase()
    );
    if (match) {
      const ability = getDefaultSpellcastingAbility(match);
      if (ability) return ability;
    }
  }
  return character.spellcasting.ability;
}

export function getSpellSaveDCForSpell(
  character: Character,
  spell: Pick<SpellEntry, 'sourceClass'>
): number {
  const ability = getSpellcastingAbilityForSpell(character, spell);
  return BASE_SPELL_DC + getProficiencyBonus(character.level) + getAbilityMod(character.abilities[ability]);
}

export function getSpellAttackBonusForSpell(
  character: Character,
  spell: Pick<SpellEntry, 'sourceClass'>
): number {
  const ability = getSpellcastingAbilityForSpell(character, spell);
  return getProficiencyBonus(character.level) + getAbilityMod(character.abilities[ability]);
}

export function createClassEntry(
  name: string,
  level = 1,
  subclass = '',
  overrides?: Partial<ClassEntry>
): ClassEntry {
  const rule = lookupClassRule(name);
  return {
    id: overrides?.id ?? uid('cls'),
    name,
    subclass,
    level: clampLevel(level),
    hitDie: overrides?.hitDie ?? rule?.hitDie ?? 8,
    spellcastingAbility: overrides?.spellcastingAbility ?? rule?.spellcastingAbility,
  };
}

/**
 * Synchronizes a character's multiclass list into derived legacy fields
 * (`className`, `subclass`, `level`, `hitDice`, `hitDicePools`) and optionally
 * recalculates 2024 multiclass spell slots and Pact Magic.
 */
export function syncCharacterClasses(
  character: Character,
  classes: ClassEntry[],
  options?: { autoApplySpellSlots?: boolean }
): Character {
  const sanitized = classes.length > 0 ? classes : [createClassEntry('Fighter', 1)];
  const totalLevel = getTotalClassLevel(sanitized);
  const pools = computeHitDicePools(sanitized, getCharacterHitDicePools(character));
  const primary = sanitized[0];

  const spellcasting = options?.autoApplySpellSlots
    ? {
        ...character.spellcasting,
        slots: computeMulticlassSpellSlots(sanitized, character.spellcasting.slots),
        pactMagic: computeMulticlassPactMagic(sanitized, character.spellcasting.pactMagic),
      }
    : character.spellcasting;

  return {
    ...character,
    classes: sanitized,
    className: primary.name,
    subclass: primary.subclass,
    level: totalLevel,
    hitDice: pools[0],
    hitDicePools: pools,
    spellcasting,
  };
}

export function normalizeCharacter(raw: Character): Character {
  const classes = getCharacterClasses(raw);
  const pools =
    raw.hitDicePools && raw.hitDicePools.length > 0
      ? raw.hitDicePools
      : computeHitDicePools(classes, raw.hitDice ? [raw.hitDice] : undefined);
  const inspMax = getHeroicInspirationMax(raw);
  const inspCount = getHeroicInspirationCount(raw);
  return {
    ...raw,
    classes,
    hitDicePools: pools,
    hitDice: pools[0],
    level: getTotalClassLevel(classes),
    heroicInspiration: inspCount > 0,
    heroicInspirationCount: inspCount,
    heroicInspirationMax: inspMax,
    companions: Array.isArray(raw.companions) ? raw.companions : [],
    containers: Array.isArray(raw.containers) ? raw.containers : [],
  };
}
