import type {
  AbilityKey,
  AbilityScores,
  Character,
  ClassEntry,
  FeatureEntry,
  ResourceTracker,
  SkillKey,
} from '../types/dnd';
import {
  BACKGROUND_CATALOG_2024,
  CLASS_CATALOG_2024,
  lookupBackgroundCatalog,
  lookupClassCatalog,
  lookupSpeciesCatalog,
  SPECIES_CATALOG_2024,
  type CatalogFeature,
  type CatalogResourceTemplate,
  type ClassCatalogEntry,
  type SpeciesTrait,
} from '../data/catalog2024';
import { rollExpression, type DiceDependencies } from './dice';
import {
  checkMulticlassPrerequisites,
  getCharacterClasses,
  getEffectiveCasterLevel,
  getTotalClassLevel,
  getWarlockLevel,
  getWarlockPactMagic,
  lookupClassRule,
  syncCharacterClasses,
} from './multiclass';
import {
  ABILITIES,
  clamp,
  clampLevel,
  getAbilityMod,
  getProficiencyBonus,
  SKILLS,
  uid,
} from './rules';

export const STANDARD_ARRAY: readonly number[] = [15, 14, 13, 12, 10, 8];
export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;
export const POINT_BUY_COSTS: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};

export interface RolledAbilityResult {
  rolls: number[];
  keptIndices: number[];
  total: number;
  breakdown: string;
}

export interface ClassSkillAllowance {
  source: string;
  count: number;
  choices: SkillKey[] | 'any';
}

export interface PlannedResourceUpdate {
  name: string;
  max: number;
  recharge: ResourceTracker['recharge'];
  shortRestRecovery?: number;
  notes?: string;
  existingId?: string;
  previousMax?: number;
}

export interface ChoicePrompt {
  id: string;
  kind: 'subclass' | 'skill' | 'asi' | 'epic-boon' | 'feature';
  className: string;
  classLevel: number;
  title: string;
  description: string;
  suggestedSubclasses?: string[];
  skillCount?: number;
  skillChoices?: SkillKey[] | 'any';
}

export interface ClassDelta {
  name: string;
  fromLevel: number;
  toLevel: number;
  hitDie: number;
  isNewClass: boolean;
  levelsGained: number;
  averageHpGain: number;
}

export interface LevelUpPlan {
  previousTotalLevel: number;
  nextTotalLevel: number;
  previousPb: number;
  nextPb: number;
  prevCasterLevel: number;
  nextCasterLevel: number;
  prevPact: { level: number; max: number };
  nextPact: { level: number; max: number };
  classDeltas: ClassDelta[];
  addedClasses: ClassDelta[];
  prerequisiteWarnings: string[];
  levelsGainedHitDice: { className: string; hitDie: number; levelNumber: number }[];
  averageHpGain: number;
  bonusHpFromSpeciesOrFeat: number;
  fixedFeaturesToAdd: Omit<FeatureEntry, 'id'>[];
  skippedDuplicateFeatures: string[];
  resourcesToSync: PlannedResourceUpdate[];
  choicePrompts: ChoicePrompt[];
  proficiencyGrants: string[];
}

export interface LevelUpSelections {
  hpGain: number;
  selectedFeatureKeys: Set<string>;
  applyResources: boolean;
  pickedSkills: SkillKey[];
  subclassByClass: Record<string, string>;
  autoApplySpellSlots: boolean;
  applyProficiencies: boolean;
}

export interface CreationFeatureCandidate {
  key: string;
  feature: Omit<FeatureEntry, 'id'>;
  isChoice: boolean;
  resourceTemplate?: {
    template: CatalogResourceTemplate;
    classLevel: number;
  };
}

export function getPointBuyCost(score: number): number {
  const clamped = Math.floor(score);
  if (clamped < POINT_BUY_MIN) return 0;
  if (clamped > POINT_BUY_MAX) return Infinity;
  return POINT_BUY_COSTS[clamped] ?? Infinity;
}

export function getPointBuyTotal(baseScores: AbilityScores): number {
  return ABILITIES.reduce((sum, { key }) => sum + getPointBuyCost(baseScores[key]), 0);
}

export function getPointBuyRemaining(baseScores: AbilityScores): number {
  return POINT_BUY_BUDGET - getPointBuyTotal(baseScores);
}

export function rollAbilityScoreArray(deps?: DiceDependencies): RolledAbilityResult[] {
  const results: RolledAbilityResult[] = [];
  for (let i = 0; i < 6; i++) {
    const rolled = rollExpression('4d6kh3', { label: `Ability ${i + 1}`, deps });
    if (rolled && rolled.terms[0]) {
      const term = rolled.terms[0];
      results.push({
        rolls: term.rolls,
        keptIndices: term.keptIndices,
        total: rolled.total,
        breakdown: rolled.breakdown,
      });
    }
  }
  return results;
}

export function applyBackgroundBoosts(
  baseScores: AbilityScores,
  boosts: Partial<Record<AbilityKey, number>>
): AbilityScores {
  const out: AbilityScores = { ...baseScores };
  for (const { key } of ABILITIES) {
    const bonus = boosts[key] ?? 0;
    out[key] = clamp(Math.floor(baseScores[key]) + Math.floor(bonus), 1, 20);
  }
  return out;
}

export function getAverageHitDieGain(hitDie: number): number {
  return Math.floor(Math.max(2, hitDie) / 2) + 1;
}

export function getBonusHpPerLevel(speciesName: string, originFeatOrFeatures: string | FeatureEntry[]): number {
  let bonus = 0;
  if (speciesName.trim().toLowerCase().includes('dwarf')) {
    bonus += 1;
  }
  const hasTough =
    typeof originFeatOrFeatures === 'string'
      ? originFeatOrFeatures.trim().toLowerCase() === 'tough'
      : originFeatOrFeatures.some((f) => f.name.trim().toLowerCase() === 'tough');
  if (hasTough) bonus += 2;
  return bonus;
}

export function computeStartingHp(
  classes: ClassEntry[],
  conMod: number,
  speciesName: string,
  originFeat: string,
  mode: 'average' | 'max-all' = 'average'
): number {
  const totalLevel = getTotalClassLevel(classes);
  let hp = 0;
  let firstLevelDone = false;

  for (const cls of classes) {
    const die = cls.hitDie || lookupClassRule(cls.name)?.hitDie || 8;
    const lvl = Math.max(1, Math.floor(cls.level || 1));
    for (let i = 0; i < lvl; i++) {
      if (!firstLevelDone) {
        hp += Math.max(1, die + conMod);
        firstLevelDone = true;
      } else {
        const raw = mode === 'max-all' ? die : getAverageHitDieGain(die);
        hp += Math.max(1, raw + conMod);
      }
    }
  }

  hp += getBonusHpPerLevel(speciesName, originFeat) * totalLevel;
  return Math.max(1, hp);
}

/**
 * Saving throw proficiencies come ONLY from the primary (starting) class in D&D 2024.
 */
export function getPrimaryClassSaves(primaryClassName: string): Character['saves'] {
  const saves: Character['saves'] = {
    str: false,
    dex: false,
    con: false,
    int: false,
    wis: false,
    cha: false,
  };
  const cat = lookupClassCatalog(primaryClassName);
  if (cat) {
    saves[cat.saves[0]] = true;
    saves[cat.saves[1]] = true;
  }
  return saves;
}

export function formatPrimaryProficiencies(primaryClassName: string, backgroundTool?: string): string {
  const parts: string[] = [];
  const cat = lookupClassCatalog(primaryClassName);
  if (cat) {
    if (cat.armorTraining && cat.armorTraining !== 'None') parts.push(cat.armorTraining);
    if (cat.weaponTraining && cat.weaponTraining !== 'None') parts.push(cat.weaponTraining);
    if (cat.toolTraining && cat.toolTraining !== 'None') parts.push(cat.toolTraining);
  }
  if (backgroundTool && backgroundTool.trim()) {
    parts.push(backgroundTool.trim());
  }
  return parts.join('; ');
}

export function formatMulticlassProficiencyGrant(className: string): string | null {
  const cat = lookupClassCatalog(className);
  if (!cat) return null;
  const parts: string[] = [];
  if (cat.multiclass.armor && cat.multiclass.armor !== 'None') parts.push(cat.multiclass.armor);
  if (cat.multiclass.weapons && cat.multiclass.weapons !== 'None') parts.push(cat.multiclass.weapons);
  if (cat.multiclass.tools && cat.multiclass.tools !== 'None') parts.push(cat.multiclass.tools);
  if (parts.length === 0) return null;
  return `${cat.name}: ${parts.join(', ')}`;
}

export function computeCreationSkillAllowances(
  classes: ClassEntry[],
  speciesName: string
): ClassSkillAllowance[] {
  const allowances: ClassSkillAllowance[] = [];
  const primary = classes[0];
  if (primary) {
    const primaryCat = lookupClassCatalog(primary.name);
    if (primaryCat) {
      allowances.push({
        source: primaryCat.name,
        count: primaryCat.skillCount,
        choices: primaryCat.skillChoices,
      });
    }
  }

  for (let i = 1; i < classes.length; i++) {
    const cat = lookupClassCatalog(classes[i].name);
    if (cat && cat.multiclass.skillCount > 0) {
      allowances.push({
        source: `${cat.name} (multiclass)`,
        count: cat.multiclass.skillCount,
        choices: cat.multiclass.skillChoices,
      });
    }
  }

  if (speciesName.trim().toLowerCase() === 'human') {
    allowances.push({
      source: 'Human (Skillful)',
      count: 1,
      choices: 'any',
    });
  }

  return allowances;
}

export function getSkillLabel(key: SkillKey): string {
  return SKILLS.find((s) => s.key === key)?.label ?? key;
}

export function computeEffectiveSpeciesSpeed(speciesName: string, lineageName?: string): number {
  const species = lookupSpeciesCatalog(speciesName);
  if (!species) return 30;
  if (lineageName && species.lineages) {
    const lineage = species.lineages.find((l) => l.name.toLowerCase() === lineageName.toLowerCase());
    if (lineage?.speedOverride !== undefined) return lineage.speedOverride;
  }
  return species.baseSpeed;
}

export function computeEffectiveSpeciesSenses(speciesName: string, lineageName?: string): string {
  const species = lookupSpeciesCatalog(speciesName);
  if (!species) return 'Normal vision';
  if (lineageName && species.lineages) {
    const lineage = species.lineages.find((l) => l.name.toLowerCase() === lineageName.toLowerCase());
    if (lineage?.sensesOverride) return lineage.sensesOverride;
  }
  return species.senses;
}

export function featureKey(source: string, name: string): string {
  return `${source.trim().toLowerCase()}::${name.trim().toLowerCase()}`;
}

export function collectCreationFeatures(params: {
  classes: ClassEntry[];
  speciesName: string;
  lineageName?: string;
  backgroundName: string;
  originFeatName?: string;
  originFeatSummary?: string;
}): CreationFeatureCandidate[] {
  const { classes, speciesName, lineageName, backgroundName, originFeatName, originFeatSummary } = params;
  const totalLevel = getTotalClassLevel(classes);
  const candidates: CreationFeatureCandidate[] = [];

  for (const cls of classes) {
    const cat = lookupClassCatalog(cls.name);
    if (!cat) continue;
    const lvl = clampLevel(cls.level);
    for (const f of cat.features) {
      if (f.level > lvl) continue;
      const source = `${cat.name} ${f.level}`;
      const displayName =
        f.isChoice === 'subclass' && cls.subclass.trim()
          ? `${cat.name} Subclass: ${cls.subclass.trim()}`
          : f.name;
      candidates.push({
        key: featureKey(source, f.name),
        feature: {
          name: displayName,
          source,
          actionType: f.actionType,
          description: f.description,
        },
        isChoice: Boolean(f.isChoice),
        resourceTemplate: f.resourceTemplate
          ? { template: f.resourceTemplate, classLevel: lvl }
          : undefined,
      });
    }
  }

  const species = lookupSpeciesCatalog(speciesName);
  if (species) {
    const speciesSource = lineageName ? `${species.name} (${lineageName})` : species.name;
    for (const trait of species.traits) {
      if (trait.level > totalLevel) continue;
      candidates.push({
        key: featureKey(species.name, trait.name),
        feature: {
          name: trait.name,
          source: trait.level > 1 ? `${speciesSource} (L${trait.level})` : speciesSource,
          actionType: trait.actionType,
          description: trait.description,
        },
        isChoice: false,
      });
    }
  }

  const bgCat = lookupBackgroundCatalog(backgroundName);
  const featName = originFeatName?.trim() || bgCat?.originFeat;
  const featDesc = originFeatSummary?.trim() || bgCat?.originFeatSummary || 'Origin Feat granted by your background.';
  if (featName) {
    const source = backgroundName.trim() ? `Origin Feat (${backgroundName.trim()})` : 'Origin Feat';
    candidates.push({
      key: featureKey('origin-feat', featName),
      feature: {
        name: featName,
        source,
        actionType: 'Passive',
        description: featDesc,
      },
      isChoice: false,
    });
  }

  return candidates;
}

function resolveResourceMax(
  template: CatalogResourceTemplate,
  classLevel: number,
  totalLevel: number,
  abilities: AbilityScores
): number {
  const base = template.maxForLevel(classLevel, totalLevel);
  // 2024 Bardic Inspiration uses CHA modifier (minimum 1)
  if (template.name.toLowerCase() === 'bardic inspiration') {
    return Math.max(1, getAbilityMod(abilities.cha));
  }
  return Math.max(1, base);
}

export function buildCharacterResourcesFromTemplates(
  candidates: CreationFeatureCandidate[],
  selectedKeys: Set<string>,
  totalLevel: number,
  abilities: AbilityScores
): ResourceTracker[] {
  const byName = new Map<string, ResourceTracker>();
  for (const c of candidates) {
    if (!c.resourceTemplate || !selectedKeys.has(c.key)) continue;
    const { template, classLevel } = c.resourceTemplate;
    const max = resolveResourceMax(template, classLevel, totalLevel, abilities);
    byName.set(template.name.toLowerCase(), {
      id: uid('res'),
      name: template.name,
      current: max,
      max,
      recharge: template.recharge,
      shortRestRecovery: template.shortRestRecovery,
      notes: template.notes,
    });
  }
  return Array.from(byName.values());
}

/** Extracts the base species name even if formatted as "Elf (Wood Elf)". */
function parseBaseSpeciesName(rawSpecies: string): string {
  const idx = rawSpecies.indexOf('(');
  return (idx >= 0 ? rawSpecies.slice(0, idx) : rawSpecies).trim();
}

function getUnlockedFeaturesForClassDelta(
  cat: ClassCatalogEntry,
  fromLevel: number,
  toLevel: number
): CatalogFeature[] {
  return cat.features.filter((f) => f.level > fromLevel && f.level <= toLevel);
}

function getUnlockedSpeciesTraitsForDelta(
  speciesName: string,
  prevTotal: number,
  nextTotal: number
): SpeciesTrait[] {
  const base = parseBaseSpeciesName(speciesName);
  const cat = lookupSpeciesCatalog(base);
  if (!cat) return [];
  return cat.traits.filter((t) => t.level > prevTotal && t.level <= nextTotal);
}

export function buildLevelUpPlan(character: Character, nextClassesRaw: ClassEntry[]): LevelUpPlan {
  const prevClasses = getCharacterClasses(character);
  const nextClasses = nextClassesRaw.length > 0 ? nextClassesRaw : prevClasses;
  const previousTotalLevel = getTotalClassLevel(prevClasses);
  const nextTotalLevel = getTotalClassLevel(nextClasses);

  const prevByName = new Map<string, ClassEntry>();
  for (const c of prevClasses) prevByName.set(c.name.trim().toLowerCase(), c);

  const classDeltas: ClassDelta[] = [];
  const addedClasses: ClassDelta[] = [];
  const levelsGainedHitDice: { className: string; hitDie: number; levelNumber: number }[] = [];
  const conMod = getAbilityMod(character.abilities.con);

  const fixedFeaturesToAdd: Omit<FeatureEntry, 'id'>[] = [];
  const skippedDuplicateFeatures: string[] = [];
  const resourcesToSync: PlannedResourceUpdate[] = [];
  const choicePrompts: ChoicePrompt[] = [];
  const proficiencyGrants: string[] = [];

  const existingFeatureNames = new Set(
    character.features.map((f) => f.name.trim().toLowerCase())
  );

  for (const cls of nextClasses) {
    const key = cls.name.trim().toLowerCase();
    const prev = prevByName.get(key);
    const fromLevel = prev ? prev.level : 0;
    const toLevel = clampLevel(cls.level);
    if (toLevel <= fromLevel) continue;

    const hitDie = cls.hitDie || lookupClassRule(cls.name)?.hitDie || 8;
    const levelsGained = toLevel - fromLevel;
    const avgPerLevel = Math.max(1, getAverageHitDieGain(hitDie) + conMod);
    const averageHpGain = avgPerLevel * levelsGained;
    const isNewClass = fromLevel === 0;

    const delta: ClassDelta = {
      name: cls.name,
      fromLevel,
      toLevel,
      hitDie,
      isNewClass,
      levelsGained,
      averageHpGain,
    };
    classDeltas.push(delta);
    if (isNewClass) addedClasses.push(delta);

    for (let lvl = fromLevel + 1; lvl <= toLevel; lvl++) {
      levelsGainedHitDice.push({ className: cls.name, hitDie, levelNumber: lvl });
    }

    const cat = lookupClassCatalog(cls.name);
    if (!cat) continue;

    if (isNewClass) {
      const grant = formatMulticlassProficiencyGrant(cat.name);
      if (grant) proficiencyGrants.push(grant);
      if (cat.multiclass.skillCount > 0) {
        choicePrompts.push({
          id: `mc-skill-${cat.name.toLowerCase()}`,
          kind: 'skill',
          className: cat.name,
          classLevel: 1,
          title: `${cat.name} Multiclass Skill`,
          description: `Choose ${cat.multiclass.skillCount} skill proficiency from multiclassing into ${cat.name}.`,
          skillCount: cat.multiclass.skillCount,
          skillChoices: cat.multiclass.skillChoices,
        });
      }
    }

    const unlocked = getUnlockedFeaturesForClassDelta(cat, fromLevel, toLevel);
    for (const f of unlocked) {
      if (existingFeatureNames.has(f.name.trim().toLowerCase())) {
        skippedDuplicateFeatures.push(f.name);
      } else {
        fixedFeaturesToAdd.push({
          name: f.name,
          source: `${cat.name} ${f.level}`,
          actionType: f.actionType,
          description: f.description,
        });
      }

      if (f.isChoice === 'subclass') {
        choicePrompts.push({
          id: `subclass-${cat.name.toLowerCase()}`,
          kind: 'subclass',
          className: cat.name,
          classLevel: f.level,
          title: `${cat.name} Subclass (L${f.level})`,
          description: f.description,
          suggestedSubclasses: cat.suggestedSubclasses,
        });
      } else if (f.isChoice === 'asi') {
        choicePrompts.push({
          id: `asi-${cat.name.toLowerCase()}-${f.level}`,
          kind: 'asi',
          className: cat.name,
          classLevel: f.level,
          title: `${cat.name} ${f.level}: Ability Score Improvement`,
          description: f.description,
        });
      } else if (f.isChoice === 'epic-boon') {
        choicePrompts.push({
          id: `boon-${cat.name.toLowerCase()}-${f.level}`,
          kind: 'epic-boon',
          className: cat.name,
          classLevel: f.level,
          title: `${cat.name} ${f.level}: Epic Boon`,
          description: f.description,
        });
      } else if (f.isChoice === 'skill' && f.name === 'Primal Knowledge') {
        choicePrompts.push({
          id: `skill-${cat.name.toLowerCase()}-${f.level}`,
          kind: 'skill',
          className: cat.name,
          classLevel: f.level,
          title: 'Primal Knowledge (Barbarian 3)',
          description: 'Pick 1 extra Barbarian skill proficiency.',
          skillCount: 1,
          skillChoices: cat.skillChoices,
        });
      } else if (f.isChoice) {
        choicePrompts.push({
          id: `choice-${cat.name.toLowerCase()}-${f.level}-${f.name}`,
          kind: 'feature',
          className: cat.name,
          classLevel: f.level,
          title: `${cat.name} ${f.level}: ${f.name}`,
          description: f.description,
        });
      }
    }

    // Recompute any class resource templates at the new classLevel so e.g. Second Wind scales 2 -> 3 -> 4
    const seenRes = new Set<string>();
    for (const f of cat.features) {
      if (!f.resourceTemplate || f.level > toLevel) continue;
      const t = f.resourceTemplate;
      const normName = t.name.trim().toLowerCase();
      if (seenRes.has(normName)) continue;
      seenRes.add(normName);

      const newMax = resolveResourceMax(t, toLevel, nextTotalLevel, character.abilities);
      const existing = character.resources.find((r) => r.name.trim().toLowerCase() === normName);
      if (!existing) {
        // Only propose adding new resources for features unlocked or newly added class
        if (f.level > fromLevel || isNewClass) {
          resourcesToSync.push({
            name: t.name,
            max: newMax,
            recharge: t.recharge,
            shortRestRecovery: t.shortRestRecovery,
            notes: t.notes,
          });
        }
      } else if (existing.max !== newMax) {
        resourcesToSync.push({
          name: t.name,
          max: newMax,
          recharge: existing.recharge,
          shortRestRecovery: existing.shortRestRecovery ?? t.shortRestRecovery,
          notes: existing.notes ?? t.notes,
          existingId: existing.id,
          previousMax: existing.max,
        });
      }
    }
  }

  // Level-gated species traits (e.g. Aasimar L3, Dragonborn L5, Goliath L5)
  const totalDelta = Math.max(0, nextTotalLevel - previousTotalLevel);
  if (totalDelta > 0) {
    const unlockedTraits = getUnlockedSpeciesTraitsForDelta(
      character.species,
      previousTotalLevel,
      nextTotalLevel
    );
    for (const trait of unlockedTraits) {
      if (existingFeatureNames.has(trait.name.trim().toLowerCase())) {
        skippedDuplicateFeatures.push(trait.name);
      } else {
        fixedFeaturesToAdd.push({
          name: trait.name,
          source: `${parseBaseSpeciesName(character.species)} (L${trait.level})`,
          actionType: trait.actionType,
          description: trait.description,
        });
      }
    }
  }

  const bonusPerLevel = getBonusHpPerLevel(character.species, character.features);
  const bonusHpFromSpeciesOrFeat = bonusPerLevel * totalDelta;
  const averageHpGain =
    classDeltas.reduce((sum, d) => sum + d.averageHpGain, 0) + bonusHpFromSpeciesOrFeat;

  return {
    previousTotalLevel,
    nextTotalLevel,
    previousPb: getProficiencyBonus(previousTotalLevel),
    nextPb: getProficiencyBonus(nextTotalLevel),
    prevCasterLevel: getEffectiveCasterLevel(prevClasses),
    nextCasterLevel: getEffectiveCasterLevel(nextClasses),
    prevPact: getWarlockPactMagic(getWarlockLevel(prevClasses)),
    nextPact: getWarlockPactMagic(getWarlockLevel(nextClasses)),
    classDeltas,
    addedClasses,
    prerequisiteWarnings: checkMulticlassPrerequisites(nextClasses, character.abilities),
    levelsGainedHitDice,
    averageHpGain,
    bonusHpFromSpeciesOrFeat,
    fixedFeaturesToAdd,
    skippedDuplicateFeatures,
    resourcesToSync,
    choicePrompts,
    proficiencyGrants,
  };
}

export function applyLevelUpPlan(
  character: Character,
  nextClassesInput: ClassEntry[],
  plan: LevelUpPlan,
  selections: LevelUpSelections
): Character {
  // Apply chosen subclasses to matching class rows
  const nextClasses = nextClassesInput.map((c) => {
    const chosen = selections.subclassByClass[c.name]?.trim();
    return chosen ? { ...c, subclass: chosen } : c;
  });

  // 1. Add selected features (deduplicating case-insensitively)
  const existingNames = new Set(character.features.map((f) => f.name.trim().toLowerCase()));
  const nextFeatures: FeatureEntry[] = [...character.features];
  for (const f of plan.fixedFeaturesToAdd) {
    const fKey = featureKey(f.source, f.name);
    if (!selections.selectedFeatureKeys.has(fKey)) continue;
    const matchSubclass = f.name.endsWith('Subclass')
      ? Object.entries(selections.subclassByClass).find(
          ([clsName]) => f.source.toLowerCase().startsWith(clsName.toLowerCase())
        )?.[1]?.trim()
      : '';
    const finalName = matchSubclass ? `${f.name}: ${matchSubclass}` : f.name;
    if (existingNames.has(finalName.toLowerCase()) || existingNames.has(f.name.trim().toLowerCase())) {
      continue;
    }
    existingNames.add(finalName.toLowerCase());
    nextFeatures.push({
      id: uid('feat'),
      ...f,
      name: finalName,
    });
  }

  // 2. Sync or add resources
  let nextResources = [...character.resources];
  if (selections.applyResources) {
    for (const r of plan.resourcesToSync) {
      if (r.existingId) {
        nextResources = nextResources.map((cur) => {
          if (cur.id !== r.existingId) return cur;
          const delta = Math.max(0, r.max - cur.max);
          return {
            ...cur,
            max: r.max,
            current: clamp(cur.current + delta, 0, r.max),
          };
        });
      } else {
        const exists = nextResources.some(
          (cur) => cur.name.trim().toLowerCase() === r.name.trim().toLowerCase()
        );
        if (!exists) {
          nextResources.push({
            id: uid('res'),
            name: r.name,
            current: r.max,
            max: r.max,
            recharge: r.recharge,
            shortRestRecovery: r.shortRestRecovery,
            notes: r.notes,
          });
        }
      }
    }
  }

  // 3. Apply newly picked skill proficiencies (do not downgrade Expertise)
  const nextSkills = { ...character.skills };
  for (const skill of selections.pickedSkills) {
    if (nextSkills[skill] === 'none') {
      nextSkills[skill] = 'proficient';
    }
  }

  // 4. Append multiclass armor/weapon/tool grants cleanly
  let nextProficiencies = character.proficiencies;
  if (selections.applyProficiencies && plan.proficiencyGrants.length > 0) {
    const existingLower = nextProficiencies.toLowerCase();
    const additions = plan.proficiencyGrants.filter(
      (g) => !existingLower.includes(g.toLowerCase())
    );
    if (additions.length > 0) {
      nextProficiencies = [nextProficiencies.trim(), ...additions].filter(Boolean).join('; ');
    }
  }

  // 5. Apply HP gain (min 0 so users cannot accidentally kill themselves with negative values)
  const hpGain = Math.max(0, Math.floor(selections.hpGain || 0));
  const nextMaxHp = Math.max(1, character.hp.max + hpGain);
  const nextCurrentHp = Math.min(nextMaxHp, character.hp.current + hpGain);

  const synced = syncCharacterClasses(
    {
      ...character,
      hp: {
        ...character.hp,
        max: nextMaxHp,
        current: nextCurrentHp,
      },
      features: nextFeatures,
      resources: nextResources,
      skills: nextSkills,
      proficiencies: nextProficiencies,
      updatedAt: new Date().toISOString(),
    },
    nextClasses,
    { autoApplySpellSlots: selections.autoApplySpellSlots }
  );

  return synced;
}

export function hasLevelIncrease(prevClasses: ClassEntry[], nextClasses: ClassEntry[]): boolean {
  const prevByName = new Map<string, number>();
  for (const c of prevClasses) prevByName.set(c.name.trim().toLowerCase(), c.level);
  for (const c of nextClasses) {
    const prevLvl = prevByName.get(c.name.trim().toLowerCase()) ?? 0;
    if (c.level > prevLvl) return true;
  }
  return false;
}

export { CLASS_CATALOG_2024, SPECIES_CATALOG_2024, BACKGROUND_CATALOG_2024 };
