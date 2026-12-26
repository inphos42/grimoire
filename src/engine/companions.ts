import type {
  AbilityKey,
  Character,
  Companion,
  CompanionAction,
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
