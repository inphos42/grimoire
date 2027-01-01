import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search } from 'lucide-react';
import type { Character, CompendiumEntry } from '../types/dnd';
import {
  applyMissingFeatures,
  collectMissingFeatures,
  type MissingFeatureCandidate,
} from '../engine/featureDiff';
import { Modal } from './Modal';

type DiffTab = 'character' | 'feats' | 'all';

export function MissingFeaturesModal({
  open,
  character,
  compendium,
  onClose,
  onApply,
}: {
  open: boolean;
  character: Character;
  compendium: CompendiumEntry[];
  onClose: () => void;
  onApply: (updated: Character, addedFeatures: number, addedResources: number) => void;
}) {
  const [tab, setTab] = useState<DiffTab>('character');
  const [search, setSearch] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [includeResources, setIncludeResources] = useState(true);

  const wasOpenRef = useRef(false);

  const diff = useMemo(
    () => (open ? collectMissingFeatures(character, compendium) : null),
    [open, character, compendium]
  );

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened || !diff) return;
    setSearch('');
    setIncludeResources(true);
    setSelectedKeys(new Set(diff.forCharacter.map((c) => c.key)));
    if (diff.forCharacter.length > 0) setTab('character');
    else if (diff.compendiumFeats.length > 0) setTab('feats');
    else setTab('all');
  }, [open, diff]);

  const allMissing = useMemo<MissingFeatureCandidate[]>(() => {
    if (!diff) return [];
    return [...diff.forCharacter, ...diff.compendiumFeats, ...diff.otherCompendium];
  }, [diff]);

  const visibleList = useMemo<MissingFeatureCandidate[]>(() => {
    if (!diff) return [];
    const base =
      tab === 'character'
        ? diff.forCharacter
        : tab === 'feats'
          ? diff.compendiumFeats
          : allMissing;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.feature.name.toLowerCase().includes(q) ||
        c.feature.source.toLowerCase().includes(q) ||
        c.feature.actionType.toLowerCase().includes(q) ||
        c.feature.description.toLowerCase().includes(q)
    );
  }, [diff, tab, search, allMissing]);

  const selectedCandidates = useMemo(
    () => allMissing.filter((c) => selectedKeys.has(c.key)),
    [allMissing, selectedKeys]
  );

  const selectedResourceCount = selectedCandidates.filter((c) => Boolean(c.resourcePreview)).length;

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const c of visibleList) next.add(c.key);
      return next;
    });
  };

  const clearVisible = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const c of visibleList) next.delete(c.key);
      return next;
    });
  };

  const handleApply = () => {
    if (selectedCandidates.length === 0) return;
    const result = applyMissingFeatures(character, selectedCandidates, { includeResources });
    onApply(result.character, result.addedFeatures, result.addedResources);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Find Missing Features"
      subtitle={`Compare ${character.name} against the Compendium and 2024 PHB definitions`}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="codex-btn-ghost px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={selectedCandidates.length === 0}
            onClick={handleApply}
            className="codex-btn-primary px-4 py-2 text-sm disabled:opacity-40"
          >
            Add {selectedCandidates.length} Selected
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="inline-flex rounded-lg p-0.5 bg-[var(--elevated)] border border-[var(--border)] overflow-x-auto">
            {(
              [
                { id: 'character', label: `For Character (${diff?.forCharacter.length ?? 0})` },
                { id: 'feats', label: `Feats & Custom (${diff?.compendiumFeats.length ?? 0})` },
                { id: 'all', label: `All (${allMissing.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={selectAllVisible}
              disabled={visibleList.length === 0}
              className="text-[var(--primary)] hover:underline disabled:opacity-40"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={clearVisible}
              disabled={visibleList.length === 0}
              className="text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-40"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search missing features, traits, or feats..."
            className="codex-input w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>

        {visibleList.length === 0 ? (
          <div className="codex-elevated p-6 text-center space-y-1">
            <p className="text-sm font-medium text-[var(--text)]">
              {search.trim()
                ? 'No missing features match your search.'
                : tab === 'character'
                  ? `No missing class, species, or background features found for ${character.name}.`
                  : 'No missing compendium features in this list.'}
            </p>
            {diff && diff.alreadyHasCount > 0 && (
              <p className="text-xs text-[var(--muted)]">
                Already on sheet: {diff.alreadyHasCount} matching feature(s).
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
            {visibleList.map((item) => {
              const checked = selectedKeys.has(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleKey(item.key)}
                  aria-pressed={checked}
                  className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start gap-3 ${
                    checked
                      ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                      : 'border-[var(--border)] bg-[var(--elevated)]/40 hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded border shrink-0 flex items-center justify-center ${
                      checked
                        ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]'
                        : 'border-[var(--border-strong)]'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium text-sm text-[var(--text)]">
                        {item.feature.name}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--muted)] shrink-0">
                        {item.feature.actionType} · {item.sourceLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--muted)] line-clamp-2 leading-relaxed">
                      {item.feature.description}
                    </p>
                    {item.resourcePreview && (
                      <p className="font-mono text-[11px] text-[var(--primary)]">
                        + Tracker: {item.resourcePreview}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {selectedResourceCount > 0 && (
          <label className="flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={includeResources}
              onChange={(e) => setIncludeResources(e.target.checked)}
            />
            Also add {selectedResourceCount} matching limited-use resource tracker(s)
          </label>
        )}
      </div>
    </Modal>
  );
}
