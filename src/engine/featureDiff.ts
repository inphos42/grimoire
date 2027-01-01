import type {
  Character,
  CompendiumEntry,
  FeatureEntry,
  ResourceTracker,
} from '../types/dnd';
import { defaultIdGenerator, systemClock, type Clock, type IdGenerator } from './ports';
import { getCharacterClasses, getTotalClassLevel } from './multiclass';
import {
  buildCharacterResourcesFromTemplates,
  collectCreationFeatures,
  type CreationFeatureCandidate,
} from './creation';
import { getAbilityMod } from './rules';

export type MissingFeatureGroup = 'character' | 'compendium-feat' | 'compendium-other';

export interface MissingFeatureCandidate {
  key: string;
  group: MissingFeatureGroup;
  feature: Omit<FeatureEntry, 'id'>;
  sourceLabel: string;
  resourcePreview?: string;
  resourceTemplate?: CreationFeatureCandidate['resourceTemplate'];
}

export interface MissingFeaturesDiff {
  forCharacter: MissingFeatureCandidate[];
  compendiumFeats: MissingFeatureCandidate[];
  otherCompendium: MissingFeatureCandidate[];
  alreadyHasCount: number;
}

function normalizeName(value: string): string {
  return value.trim().toLowerCase();
}

function extractSpeciesCandidates(rawSpecies: string): { base: string; lineage?: string } {
  const trimmed = rawSpecies.trim();
  const parenIdx = trimmed.indexOf('(');
  if (parenIdx >= 0) {
    const base = trimmed.slice(0, parenIdx).trim();
    const lineage = trimmed.slice(parenIdx + 1).replace(/\)$/, '').trim();
    return { base, lineage: lineage || undefined };
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    // Handles strings like "Rock Gnome" or "Wood Elf" when catalog key is the base species ("Gnome", "Elf")
    return { base: words[words.length - 1], lineage: trimmed };
  }
  return { base: trimmed };
}

function featureAlreadyOwned(existingNames: Set<string>, candidateName: string): boolean {
  const norm = normalizeName(candidateName);
  if (!norm) return true;
  if (existingNames.has(norm)) return true;
  // Treat "Fighter Subclass: Champion" as satisfying "Fighter Subclass" (and vice versa)
  if (norm.endsWith('subclass')) {
    for (const owned of existingNames) {
      if (owned.startsWith(`${norm}:`)) return true;
    }
  }
  const colonIdx = norm.indexOf(':');
  if (colonIdx > 0 && norm.slice(0, colonIdx).endsWith('subclass')) {
    if (existingNames.has(norm.slice(0, colonIdx).trim())) return true;
  }
  return false;
}

function formatResourcePreview(
  tpl: CreationFeatureCandidate['resourceTemplate'],
  totalLevel: number,
  character: Character
): string | undefined {
  if (!tpl) return undefined;
  const rawMax = tpl.template.maxForLevel(tpl.classLevel, totalLevel);
  const max =
    tpl.template.name.toLowerCase() === 'bardic inspiration'
      ? Math.max(1, getAbilityMod(character.abilities.cha))
      : Math.max(1, rawMax);
  return `${tpl.template.name} (${max}/${tpl.template.recharge} Rest)`;
}

/**
 * Diffs a character's current features/traits against the 2024 character catalog
 * (classes, levels, species, background) and the active Library Compendium.
 */
export function collectMissingFeatures(
  character: Character,
  compendium: CompendiumEntry[]
): MissingFeaturesDiff {
  const existingNames = new Set(character.features.map((f) => normalizeName(f.name)));
  const seenCandidateNames = new Set<string>();
  const classes = getCharacterClasses(character);
  const totalLevel = getTotalClassLevel(classes);

  const primarySpecies = extractSpeciesCandidates(character.species);
  let creationCandidates = collectCreationFeatures({
    classes,
    speciesName: character.species,
    lineageName: primarySpecies.lineage,
    backgroundName: character.background,
  });

  // Fallback for "Rock Gnome" / "Wood Elf" style names where catalog stores "Gnome" / "Elf"
  const hasSpeciesTrait = creationCandidates.some(
    (c) => c.feature.source.toLowerCase().includes(primarySpecies.base.toLowerCase())
  );
  if (!hasSpeciesTrait && primarySpecies.base !== character.species.trim()) {
    const fallbackCandidates = collectCreationFeatures({
      classes: [],
      speciesName: primarySpecies.base,
      lineageName: primarySpecies.lineage,
      backgroundName: '',
    });
    creationCandidates = [...creationCandidates, ...fallbackCandidates];
  }

  const forCharacter: MissingFeatureCandidate[] = [];
  let alreadyHasCount = 0;

  for (const c of creationCandidates) {
    const norm = normalizeName(c.feature.name);
    if (featureAlreadyOwned(existingNames, c.feature.name)) {
      alreadyHasCount += 1;
      seenCandidateNames.add(norm);
      continue;
    }
    if (seenCandidateNames.has(norm)) continue;
    seenCandidateNames.add(norm);
    forCharacter.push({
      key: `char::${c.key}`,
      group: 'character',
      feature: c.feature,
      sourceLabel: c.feature.source,
      resourcePreview: formatResourcePreview(c.resourceTemplate, totalLevel, character),
      resourceTemplate: c.resourceTemplate,
    });
  }

  const compendiumFeats: MissingFeatureCandidate[] = [];
  const otherCompendium: MissingFeatureCandidate[] = [];

  for (const entry of compendium) {
    if (!entry.featureData) continue;
    const feat = entry.featureData;
    const norm = normalizeName(feat.name);
    if (featureAlreadyOwned(existingNames, feat.name)) {
      if (!seenCandidateNames.has(norm)) alreadyHasCount += 1;
      seenCandidateNames.add(norm);
      continue;
    }
    if (seenCandidateNames.has(norm)) continue;
    seenCandidateNames.add(norm);

    const isFeatOrCustom =
      entry.category === 'Feats' ||
      (entry.category !== 'Classes' &&
        entry.category !== 'Species' &&
        entry.category !== 'Backgrounds');

    const candidate: MissingFeatureCandidate = {
      key: `comp::${entry.id}`,
      group: isFeatOrCustom ? 'compendium-feat' : 'compendium-other',
      feature: {
        name: feat.name,
        source: feat.source || entry.source,
        actionType: feat.actionType || 'Passive',
        description: feat.description || entry.summary,
      },
      sourceLabel: `${entry.category} · ${entry.source}`,
    };

    if (isFeatOrCustom) compendiumFeats.push(candidate);
    else otherCompendium.push(candidate);
  }

  return {
    forCharacter,
    compendiumFeats,
    otherCompendium,
    alreadyHasCount,
  };
}

export function applyMissingFeatures(
  character: Character,
  candidates: MissingFeatureCandidate[],
  options?: {
    includeResources?: boolean;
    idGenerator?: IdGenerator;
    clock?: Clock;
  }
): { character: Character; addedFeatures: number; addedResources: number } {
  const idGen = options?.idGenerator ?? defaultIdGenerator;
  const clock = options?.clock ?? systemClock;
  const includeResources = options?.includeResources !== false;

  const existingNames = new Set(character.features.map((f) => normalizeName(f.name)));
  const nextFeatures: FeatureEntry[] = [...character.features];
  const addedForTemplates: CreationFeatureCandidate[] = [];
  const selectedTemplateKeys = new Set<string>();
  let addedFeatures = 0;

  for (const c of candidates) {
    const norm = normalizeName(c.feature.name);
    if (!norm || featureAlreadyOwned(existingNames, c.feature.name)) continue;
    existingNames.add(norm);
    nextFeatures.push({
      ...c.feature,
      id: idGen.next('feat'),
    });
    addedFeatures += 1;
    if (c.resourceTemplate) {
      addedForTemplates.push({
        key: c.key,
        feature: c.feature,
        isChoice: false,
        resourceTemplate: c.resourceTemplate,
      });
      selectedTemplateKeys.add(c.key);
    }
  }

  let nextResources: ResourceTracker[] = character.resources;
  let addedResources = 0;
  if (includeResources && addedForTemplates.length > 0) {
    const totalLevel = getTotalClassLevel(getCharacterClasses(character));
    const built = buildCharacterResourcesFromTemplates(
      addedForTemplates,
      selectedTemplateKeys,
      totalLevel,
      character.abilities
    );
    const existingResNames = new Set(character.resources.map((r) => normalizeName(r.name)));
    const freshResources: ResourceTracker[] = [];
    for (const r of built) {
      if (existingResNames.has(normalizeName(r.name))) continue;
      existingResNames.add(normalizeName(r.name));
      freshResources.push({ ...r, id: idGen.next('res') });
    }
    if (freshResources.length > 0) {
      nextResources = [...character.resources, ...freshResources];
      addedResources = freshResources.length;
    }
  }

  if (addedFeatures === 0 && addedResources === 0) {
    return { character, addedFeatures: 0, addedResources: 0 };
  }

  return {
    character: {
      ...character,
      features: nextFeatures,
      resources: nextResources,
      updatedAt: clock.isoNow(),
    },
    addedFeatures,
    addedResources,
  };
}
