import type { CompendiumEntry } from '../types/dnd';

export const SRD_SOURCE_LABEL = 'SRD 5.2';
export const SRD_ATTRIBUTION =
  'Includes material from the System Reference Document 5.2 (SRD 5.2) by Wizards of the Coast LLC, licensed under CC-BY-4.0.';

let cachedSrdPromise: Promise<CompendiumEntry[]> | null = null;

/**
 * Lazy-loads the bundled CC-BY-4.0 SRD 5.2 compendium JSON as a code-split chunk
 * so initial startup stays fast and all SRD entries remain available offline.
 */
export function loadSrdCompendium(): Promise<CompendiumEntry[]> {
  if (!cachedSrdPromise) {
    cachedSrdPromise = import('./srd2024.json').then(
      (mod) => (mod.default ?? mod) as unknown as CompendiumEntry[]
    );
  }
  return cachedSrdPromise;
}

/**
 * Merges user/default compendium entries with the read-only built-in SRD 5.2 layer.
 * Entries in `baseEntries` take precedence when `(category, normalizedName)` matches,
 * preserving hand-crafted PHB/DMG/MM 2024 IDs and custom imported overrides.
 */
export function mergeCompendiumWithSrd(
  baseEntries: CompendiumEntry[],
  srdEntries: CompendiumEntry[]
): CompendiumEntry[] {
  if (srdEntries.length === 0) return baseEntries;
  const seenKeys = new Set<string>();
  const seenIds = new Set<string>();
  for (const entry of baseEntries) {
    seenIds.add(entry.id);
    seenKeys.add(`${entry.category}::${entry.name.trim().toLowerCase()}`);
  }
  const additions: CompendiumEntry[] = [];
  for (const entry of srdEntries) {
    const key = `${entry.category}::${entry.name.trim().toLowerCase()}`;
    if (seenIds.has(entry.id) || seenKeys.has(key)) continue;
    seenIds.add(entry.id);
    seenKeys.add(key);
    additions.push(entry);
  }
  return additions.length > 0 ? [...baseEntries, ...additions] : baseEntries;
}
