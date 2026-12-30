import type {
  AbilityKey,
  Character,
  Companion,
  CompanionAction,
  CompendiumEntry,
  SkillKey,
} from '../types/dnd';
import { getCharacterClasses } from './multiclass';
import {
  clamp,
  getAbilityMod,
  getProficiencyBonus,
  SKILLS,
} from './rules';

export interface ResolvedCompanionStats {
  ac: number;
  maxHp: number;
  proficiencyBonus: number;
  spellSaveDC: number | null;
  actions: CompanionAction[];
  scalingNote: string | null;
}

export function getOwnerRangerLevel(owner: Character): number {
  const ranger = getCharacterClasses(owner).find(
    (c) => c.name.trim().toLowerCase() === 'ranger'
  );
  return ranger ? ranger.level : owner.level;
}

/**
 * Resolves live stats for scaling companions (2024 PHB Beast Master Primal Companions).
 * Non-scaling companions return their own stored stats unchanged.
 */
export function resolveCompanionStats(
  owner: Character,
  companion: Companion
): ResolvedCompanionStats {
  const mode = companion.scalingMode ?? 'none';
  if (mode === 'none') {
    return {
      ac: companion.ac,
      maxHp: companion.hp.max,
      proficiencyBonus: companion.proficiencyBonus,
      spellSaveDC: null,
      actions: companion.actions,
      scalingNote: null,
    };
  }

  const pb = getProficiencyBonus(owner.level);
  const wisMod = getAbilityMod(owner.abilities.wis);
  const rangerLvl = getOwnerRangerLevel(owner);
  const spellAttack = pb + wisMod;
  const spellSaveDC = 8 + pb + wisMod;
  const ac = 13 + wisMod;
  const maxHp = mode === 'beast-sky' ? 4 + 4 * rangerLvl : 5 + 5 * rangerLvl;

  const actions = companion.actions.map((act, idx) => {
    if (idx !== 0 || act.kind !== 'Attack') return act;
    return {
      ...act,
      toHit: spellAttack,
      damageBonus: 2 + wisMod,
    };
  });

  const label =
    mode === 'beast-sky'
      ? `4 + 4×${rangerLvl} HP`
      : `5 + 5×${rangerLvl} HP`;

  return {
    ac,
    maxHp,
    proficiencyBonus: pb,
    spellSaveDC,
    actions,
    scalingNote: `Auto-scaled from owner (AC 13+WIS, ${label}, PB +${pb}, DC ${spellSaveDC})`,
  };
}

export function getCompanionSaveBonus(
  companion: Companion,
  ability: AbilityKey,
  effectivePb: number
): number {
  const mod = getAbilityMod(companion.abilities[ability]);
  return mod + (companion.saves[ability] ? effectivePb : 0);
}

export function getCompanionSkillBonus(
  companion: Companion,
  skillKey: SkillKey,
  effectivePb: number
): number {
  const meta = SKILLS.find((s) => s.key === skillKey);
  if (!meta) return 0;
  const mod = getAbilityMod(companion.abilities[meta.ability]);
  const level = companion.skills[skillKey] ?? 'none';
  if (level === 'proficient') return mod + effectivePb;
  if (level === 'expertise') return mod + effectivePb * 2;
  return mod;
}

export function applyCompanionDamage(
  companion: Companion,
  amount: number
): Companion {
  const dmg = Math.max(0, Math.floor(amount));
  if (dmg === 0) return companion;
  const absorbed = Math.min(companion.hp.temp, dmg);
  const remaining = dmg - absorbed;
  return {
    ...companion,
    hp: {
      ...companion.hp,
      current: Math.max(0, companion.hp.current - remaining),
      temp: companion.hp.temp - absorbed,
    },
  };
}

export function applyCompanionHealing(
  companion: Companion,
  amount: number,
  effectiveMaxHp: number
): Companion {
  const heal = Math.max(0, Math.floor(amount));
  if (heal === 0) return companion;
  return {
    ...companion,
    hp: {
      ...companion.hp,
      current: clamp(companion.hp.current + heal, 0, Math.max(1, effectiveMaxHp)),
    },
  };
}

export function applyCompanionsLongRest(owner: Character): {
  companions: Companion[];
  healedCount: number;
} {
  const list = owner.companions ?? [];
  let healedCount = 0;
  const companions = list.map((c) => {
    if (!c.active || !c.autoHealOnLongRest) return c;
    const resolved = resolveCompanionStats(owner, c);
    if (c.hp.current < resolved.maxHp || c.hp.temp > 0) healedCount += 1;
    return {
      ...c,
      hp: {
        current: resolved.maxHp,
        max: c.scalingMode && c.scalingMode !== 'none' ? resolved.maxHp : c.hp.max,
        temp: 0,
      },
    };
  });
  return { companions, healedCount };
}

export function crToProficiencyBonus(rawCr: string | undefined): number {
  const clean = (rawCr ?? '').trim().split(/\s+/)[0] ?? '';
  if (!clean) return 2;
  let value: number;
  if (clean.includes('/')) {
    const [num, den] = clean.split('/').map(Number);
    value = den ? num / den : 0;
  } else {
    value = Number(clean);
  }
  if (!Number.isFinite(value) || value < 5) return 2;
  if (value >= 29) return 9;
  return Math.floor((value - 1) / 4) + 2;
}

export function parseMonsterSize(
  rawSize: string | undefined,
  typeLine?: string
): Companion['size'] {
  const combined = `${rawSize ?? ''} ${typeLine ?? ''}`.trim().toLowerCase();
  if (combined.startsWith('t ') || /\btiny\b/.test(combined) || rawSize?.trim().toUpperCase() === 'T') {
    return 'Tiny';
  }
  if (combined.startsWith('s ') || /\bsmall\b/.test(combined) || rawSize?.trim().toUpperCase() === 'S') {
    return 'Small';
  }
  if (combined.startsWith('l ') || /\blarge\b/.test(combined) || rawSize?.trim().toUpperCase() === 'L') {
    return 'Large';
  }
  if (
    combined.startsWith('h ') ||
    combined.startsWith('g ') ||
    /\b(huge|gargantuan)\b/.test(combined) ||
    rawSize?.trim().toUpperCase() === 'H' ||
    rawSize?.trim().toUpperCase() === 'G'
  ) {
    return 'Huge';
  }
  return 'Medium';
}

export function isCompendiumCreatureEntry(entry: CompendiumEntry): boolean {
  return Boolean(entry.companionData || entry.category === 'Monsters');
}

function parseFirstInt(raw: string | undefined, fallback: number): number {
  const match = (raw ?? '').match(/-?\d+/);
  if (!match) return fallback;
  const n = parseInt(match[0], 10);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Returns a cloned Companion payload from any compendium creature entry.
 * If an older imported Monsters entry lacks structured companionData, derives
 * a playable baseline stat block from its subtitle, stats, and summary.
 */
export function resolveCompanionDataFromEntry(
  entry: CompendiumEntry
): Omit<Companion, 'id'> | null {
  if (entry.companionData) {
    return structuredClone(entry.companionData);
  }
  if (entry.category !== 'Monsters') {
    return null;
  }

  const acHpRaw = entry.stats?.['AC / HP'] ?? '';
  const acHpParts = acHpRaw.split('/');
  const acFromSubtitle = entry.subtitle.match(/AC\s+(\d+)/i)?.[1];
  const hpFromSubtitle = entry.subtitle.match(/HP\s+(\d+)/i)?.[1];
  const crRaw = entry.stats?.['CR'] ?? entry.subtitle.match(/CR\s+([0-9/]+)/i)?.[1] ?? '';

  const ac = parseFirstInt(acHpParts[0] || acFromSubtitle, 10);
  const maxHp = Math.max(1, parseFirstInt(acHpParts[1] || hpFromSubtitle, 10));
  const speed = (entry.stats?.['Speed'] ?? '30 ft').trim() || '30 ft';
  const typeSegment = entry.subtitle.split('·')[0]?.trim() || 'Creature';
  const size = parseMonsterSize(undefined, typeSegment);
  const pb = crToProficiencyBonus(crRaw);

  return {
    name: entry.name,
    kind: 'Companion',
    creatureType: typeSegment,
    size,
    ac,
    hp: { current: maxHp, max: maxHp, temp: 0 },
    speed,
    initiativeBonus: 0,
    proficiencyBonus: pb,
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    saves: { str: false, dex: false, con: false, int: false, wis: false, cha: false },
    skills: {},
    senses: 'Passive Perception 10',
    languages: '—',
    conditions: [],
    actions: [],
    traits: '',
    notes: entry.summary || `Added from ${entry.source} compendium.`,
    active: true,
    autoHealOnLongRest: true,
    scalingMode: 'none',
  };
}

export function companionToCompendiumEntry(
  companion: Companion,
  id: string,
  source = 'Custom Companion'
): CompendiumEntry {
  const cloned = structuredClone(companion);
  const { id: _ignored, ...companionData } = cloned;
  const stats: Record<string, string> = {
    'AC / HP': `${companion.ac} / ${companion.hp.max}`,
    Speed: companion.speed,
    'STR / DEX / CON': `${companion.abilities.str} / ${companion.abilities.dex} / ${companion.abilities.con}`,
  };
  if (companion.actions[0]) {
    const a = companion.actions[0];
    const parts: string[] = [];
    if (a.toHit !== undefined && a.toHit !== null) parts.push(`${a.toHit >= 0 ? '+' : ''}${a.toHit} to hit`);
    if (a.damageDice) {
      const bonus = a.damageBonus ? `${a.damageBonus >= 0 ? '+' : ''}${a.damageBonus}` : '';
      parts.push(`${a.damageDice}${bonus}${a.damageType ? ` ${a.damageType}` : ''}`);
    }
    stats[a.name] = parts.join(', ') || a.description || a.kind;
  }

  const summary =
    companion.traits.trim() ||
    companion.notes.trim() ||
    `${companion.size} ${companion.creatureType}. AC ${companion.ac}, HP ${companion.hp.max}, Speed ${companion.speed}.`;

  return {
    id,
    name: companion.name,
    category: 'Monsters',
    subtitle: `${companion.creatureType} · AC ${companion.ac} · HP ${companion.hp.max}`,
    summary: summary.slice(0, 240),
    source,
    stats,
    companionData: {
      ...companionData,
      hp: { current: companion.hp.max, max: companion.hp.max, temp: 0 },
      conditions: [],
      active: true,
    },
  };
}
