import type {
  Character,
  CompendiumEntry,
  DiceRollResult,
  ImportPreview,
} from '../types/dnd';
import {
  defaultIdGenerator,
  systemClock,
  type Clock,
  type IdGenerator,
} from './ports';
import { resolveCompanionDataFromEntry } from './companions';

export interface ServiceDeps {
  clock?: Clock;
  idGenerator?: IdGenerator;
}

function resolveDeps(deps?: ServiceDeps): Required<ServiceDeps> {
  return {
    clock: deps?.clock ?? systemClock,
    idGenerator: deps?.idGenerator ?? defaultIdGenerator,
  };
}

export function attachCompendiumEntry(
  character: Character,
  entry: CompendiumEntry,
  deps?: ServiceDeps
): { character: Character; attachedTo: string[] } {
  const { clock, idGenerator } = resolveDeps(deps);
  const next: Character = { ...character };
  const attachedTo: string[] = [];

  if (entry.spellData) {
    next.spellcasting = {
      ...next.spellcasting,
      spells: [...next.spellcasting.spells, { ...entry.spellData, id: idGenerator.next('sp') }],
    };
    attachedTo.push('Spells');
  }
  if (entry.itemData) {
    next.inventory = [...next.inventory, { ...entry.itemData, id: idGenerator.next('inv') }];
    attachedTo.push('Gear');
  }
  if (entry.attackData) {
    next.attacks = [...next.attacks, { ...entry.attackData, id: idGenerator.next('atk') }];
    attachedTo.push('Combat');
  }
  if (entry.featureData) {
    next.features = [...next.features, { ...entry.featureData, id: idGenerator.next('feat') }];
    attachedTo.push('Features');
  }
  const companionData = resolveCompanionDataFromEntry(entry);
  if (companionData) {
    const companion = {
      ...companionData,
      id: idGenerator.next('cmp'),
      actions: companionData.actions.map((a) => ({ ...a, id: idGenerator.next('act') })),
    };
    next.companions = [...(next.companions ?? []), companion];
    attachedTo.push('Companions');
  }

  if (attachedTo.length === 0) {
    return { character, attachedTo };
  }

  next.updatedAt = clock.isoNow();
  return { character: next, attachedTo };
}

export function duplicateCharacter(source: Character, deps?: ServiceDeps): Character {
  const { clock, idGenerator } = resolveDeps(deps);
  const cloned = structuredClone(source);
  return {
    ...cloned,
    id: idGenerator.next('char'),
    name: `${source.name} (Copy)`,
    updatedAt: clock.isoNow(),
  };
}

export function deleteCharacterFromRoster(
  characters: Character[],
  activeId: string,
  targetId: string
): { characters: Character[]; activeId: string; deleted: boolean } {
  if (characters.length <= 1) {
    return { characters, activeId, deleted: false };
  }
  const remaining = characters.filter((c) => c.id !== targetId);
  if (remaining.length === characters.length) {
    return { characters, activeId, deleted: false };
  }
  const nextActiveId = activeId === targetId ? remaining[0].id : activeId;
  return { characters: remaining, activeId: nextActiveId, deleted: true };
}

export function applyImportPreview(
  characters: Character[],
  compendium: CompendiumEntry[],
  activeId: string,
  preview: ImportPreview
): {
  characters: Character[];
  compendium: CompendiumEntry[];
  activeId: string;
  switchToSheet: boolean;
} {
  let nextCharacters = characters;
  let nextActiveId = activeId;
  let switchToSheet = false;

  if (preview.characters.length > 0) {
    nextCharacters = [...preview.characters, ...characters];
    nextActiveId = preview.characters[0].id;
    switchToSheet = true;
  }

  const nextCompendium =
    preview.compendiumEntries.length > 0
      ? [...preview.compendiumEntries, ...compendium]
      : compendium;

  return {
    characters: nextCharacters,
    compendium: nextCompendium,
    activeId: nextActiveId,
    switchToSheet,
  };
}

/** Strips a trailing exhaustion suffix so rerolling does not double-apply exhaustion. */
export function buildRerollFormula(item: Pick<DiceRollResult, 'formula' | 'exhaustionPenalty'>): string {
  if (!item.exhaustionPenalty) return item.formula;
  const suffix =
    item.exhaustionPenalty > 0 ? `+${item.exhaustionPenalty}` : String(item.exhaustionPenalty);
  return item.formula.endsWith(suffix)
    ? item.formula.slice(0, -suffix.length)
    : item.formula;
}
