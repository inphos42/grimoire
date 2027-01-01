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

export type CompendiumSourceFilter = 'all' | 'srd' | 'core2024' | 'custom';
export type CompendiumCrFilter = 'all' | '0-1' | '2-4' | '5-10' | '11+';
export type CompendiumClassFilter = 'all' | 'base' | 'subclass';

export function parseCompendiumCr(entry: CompendiumEntry): number | null {
  const match = entry.subtitle.match(/\bCR\s+(\d+(?:\/\d+|\.\d+)?)\b/i);
  if (!match) return null;
  const raw = match[1];
  if (raw.includes('/')) {
    const [n, d] = raw.split('/').map(Number);
    return d ? n / d : null;
  }
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export function isSubclassEntry(entry: CompendiumEntry): boolean {
  return entry.category === 'Classes' && entry.subtitle.toLowerCase().startsWith('subclass');
}

export function classifyCompendiumSource(entry: CompendiumEntry): Exclude<CompendiumSourceFilter, 'all'> {
  if (entry.source === SRD_SOURCE_LABEL) return 'srd';
  if (/^(PHB|DMG|MM)\s+2024$/i.test(entry.source.trim())) return 'core2024';
  return 'custom';
}

export function filterCompendiumEntries(
  entries: CompendiumEntry[],
  filters: {
    category: CompendiumEntry['category'] | 'All';
    search: string;
    source?: CompendiumSourceFilter;
    spellLevel?: number | 'all';
    crBand?: CompendiumCrFilter;
    classKind?: CompendiumClassFilter;
  }
): CompendiumEntry[] {
  const q = filters.search.trim().toLowerCase();
  const sourceFilter = filters.source ?? 'all';
  const spellLevel = filters.spellLevel ?? 'all';
  const crBand = filters.crBand ?? 'all';
  const classKind = filters.classKind ?? 'all';

  return entries.filter((e) => {
    if (filters.category !== 'All' && e.category !== filters.category) return false;
    if (sourceFilter !== 'all' && classifyCompendiumSource(e) !== sourceFilter) return false;
    if (filters.category === 'Spells' && spellLevel !== 'all') {
      if ((e.spellData?.level ?? -1) !== spellLevel) return false;
    }
    if (filters.category === 'Monsters' && crBand !== 'all') {
      const cr = parseCompendiumCr(e);
      if (cr === null) return false;
      if (crBand === '0-1' && cr > 1) return false;
      if (crBand === '2-4' && (cr < 2 || cr > 4)) return false;
      if (crBand === '5-10' && (cr < 5 || cr > 10)) return false;
      if (crBand === '11+' && cr < 11) return false;
    }
    if (filters.category === 'Classes' && classKind !== 'all') {
      const sub = isSubclassEntry(e);
      if (classKind === 'subclass' && !sub) return false;
      if (classKind === 'base' && sub) return false;
    }
    if (!q) return true;
    return (
      e.name.toLowerCase().includes(q) ||
      e.subtitle.toLowerCase().includes(q) ||
      e.source.toLowerCase().includes(q) ||
      e.summary.toLowerCase().includes(q)
    );
  });
}
