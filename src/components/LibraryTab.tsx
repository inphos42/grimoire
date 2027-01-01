import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  Character,
  CompendiumCategory,
  CompendiumEntry,
  ImportPreview,
} from '../types/dnd';
import {
  detectAndParseImport,
  downloadTextFile,
  exportCharacterCraftJson,
  exportFightClubXml,
  SAMPLE_CC_CHARACTER_JSON,
  SAMPLE_CC_COMPENDIUM_JSON,
  SAMPLE_FC_CHARACTER_XML,
  SAMPLE_FC_COMPENDIUM_XML,
} from '../engine/importExport';
import { formatClassesSummary, getCharacterClasses } from '../engine/multiclass';
import { isCompendiumCreatureEntry } from '../engine/companions';
import {
  filterCompendiumEntries,
  isSubclassEntry,
  SRD_ATTRIBUTION,
  type CompendiumClassFilter,
  type CompendiumCrFilter,
  type CompendiumSourceFilter,
} from '../data/srdCompendium';
import { CharacterAvatar } from './GrimoireCrest';
import { Modal } from './Modal';

const COMPENDIUM_PAGE_SIZE = 60;

const COMPENDIUM_CATEGORIES: (CompendiumCategory | 'All')[] = [
  'All',
  'Spells',
  'Items',
  'Feats',
  'Classes',
  'Species',
  'Backgrounds',
  'Monsters',
];

export function LibraryTab({
  characters,
  activeCharacter,
  compendium,
  theme,
  onToggleTheme,
  onSwitchCharacter,
  onCreateCharacter,
  onDuplicateCharacter,
  onDeleteCharacter,
  onRemoveAllCharacters,
  onAttachEntry,
  onImportConfirm,
  onNotify,
}: {
  characters: Character[];
  activeCharacter: Character | null;
  compendium: CompendiumEntry[];
  theme: 'dark' | 'light';
  onToggleTheme: (next: 'dark' | 'light') => void;
  onSwitchCharacter: (id: string) => void;
  onCreateCharacter: () => void;
  onDuplicateCharacter: (char: Character) => void;
  onDeleteCharacter: (id: string) => void;
  onRemoveAllCharacters: () => void;
  onAttachEntry: (entry: CompendiumEntry) => void;
  onImportConfirm: (preview: ImportPreview) => void;
  onNotify: (msg: string) => void;
}) {
  const [compSearch, setCompSearch] = useState('');
  const [compCategory, setCompCategory] = useState<CompendiumCategory | 'All'>('All');
  const [compSource, setCompSource] = useState<CompendiumSourceFilter>('all');
  const [compSpellLevel, setCompSpellLevel] = useState<number | 'all'>('all');
  const [compCrBand, setCompCrBand] = useState<CompendiumCrFilter>('all');
  const [compClassKind, setCompClassKind] = useState<CompendiumClassFilter>('all');
  const [visibleCompCount, setVisibleCompCount] = useState(COMPENDIUM_PAGE_SIZE);
  const [inspectEntry, setInspectEntry] = useState<CompendiumEntry | null>(null);
  const [confirmRemoveAllOpen, setConfirmRemoveAllOpen] = useState(false);

  const [importText, setImportText] = useState('');
  const [loadedFileInfo, setLoadedFileInfo] = useState<{ name: string; sizeBytes: number } | null>(
    null
  );
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const LARGE_TEXT_THRESHOLD = 16_000;

  const filteredComp = useMemo(
    () =>
      filterCompendiumEntries(compendium, {
        category: compCategory,
        search: compSearch,
        source: compSource,
        spellLevel: compSpellLevel,
        crBand: compCrBand,
        classKind: compClassKind,
      }),
    [compendium, compCategory, compSearch, compSource, compSpellLevel, compCrBand, compClassKind]
  );

  const visibleComp = filteredComp.slice(0, visibleCompCount);
  const remainingCompCount = Math.max(0, filteredComp.length - visibleComp.length);

  const handleAnalyze = (raw: string, fileInfo?: { name: string; sizeBytes: number }) => {
    if (!raw.trim()) {
      setImportText('');
      setLoadedFileInfo(null);
      setPreview(null);
      return;
    }
    if (fileInfo || raw.length > LARGE_TEXT_THRESHOLD) {
      setImportText('');
      setLoadedFileInfo(fileInfo ?? { name: 'Pasted XML/JSON', sizeBytes: raw.length });
    } else {
      setLoadedFileInfo(null);
      setImportText(raw);
    }
    setPreview(detectAndParseImport(raw));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      handleAnalyze(content, { name: file.name, sizeBytes: file.size });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (!preview || preview.error) return;
    onImportConfirm(preview);
    setImportText('');
    setLoadedFileInfo(null);
    setPreview(null);
  };

  const handleExportXml = () => {
    if (!activeCharacter) return;
    const xml = exportFightClubXml(activeCharacter);
    const slug = activeCharacter.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'character';
    downloadTextFile(`${slug}.xml`, xml, 'application/xml');
    onNotify(`Exported ${activeCharacter.name} as Fight Club 5e XML.`);
  };

  const handleExportJson = () => {
    if (!activeCharacter) return;
    const json = exportCharacterCraftJson(activeCharacter);
    const slug = activeCharacter.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'character';
    downloadTextFile(`${slug}.json`, json, 'application/json');
    onNotify(`Exported ${activeCharacter.name} as Character Craft 5.5e JSON.`);
  };

  return (
    <div className="space-y-6">
      {/* Theme Toggle & Roster Header */}
      <section className="codex-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              Character Roster
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Stored locally in your browser via IndexedDB. No login required.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg p-1 bg-[var(--elevated)] border border-[var(--border)]">
              <button
                type="button"
                onClick={() => onToggleTheme('dark')}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  theme === 'dark'
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" /> Dark Codex
              </button>
              <button
                type="button"
                onClick={() => onToggleTheme('light')}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  theme === 'light'
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" /> Light Parchment
              </button>
            </div>

            {characters.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmRemoveAllOpen(true)}
                className="codex-btn-ghost px-3 py-2 text-xs text-[var(--crimson)] hover:border-[var(--crimson)] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove All
              </button>
            )}
            <button
              type="button"
              onClick={onCreateCharacter}
              className="codex-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> New Character
            </button>
          </div>
        </div>

        {characters.length === 0 ? (
          <div className="codex-elevated p-6 text-center space-y-2">
            <p className="font-display text-base font-semibold text-[var(--text)]">
              No characters in your roster
            </p>
            <p className="text-xs text-[var(--muted)]">
              Create a new character or import an XML / JSON sheet below to get started.
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {characters.map((char) => {
            const isActive = activeCharacter?.id === char.id;
            return (
              <div
                key={char.id}
                className={`rounded-xl p-4 border transition-colors flex flex-col justify-between gap-3 ${
                  isActive
                    ? 'border-[var(--primary)] bg-[var(--elevated)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSwitchCharacter(char.id)}
                  className="flex items-center gap-3 text-left min-w-0"
                >
                  <CharacterAvatar
                    name={char.name}
                    portraitUrl={char.portraitUrl}
                    sizeClass="w-12 h-12"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-semibold text-sm text-[var(--text)] truncate">
                      {char.name}
                    </div>
                    <div className="text-xs text-[var(--muted)] truncate">
                      {char.species} · {formatClassesSummary(getCharacterClasses(char))}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--muted)] tabular-nums mt-0.5">
                      HP {char.hp.current}/{char.hp.max}
                      {isActive ? ' · Active' : ''}
                    </div>
                  </div>
                </button>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => onSwitchCharacter(char.id)}
                    className="min-h-[32px] text-xs font-medium text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                  >
                    {isActive ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Active
                      </>
                    ) : (
                      'Open Sheet'
                    )}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Duplicate ${char.name}`}
                      onClick={() => onDuplicateCharacter(char)}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--text)]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${char.name}`}
                      onClick={() => onDeleteCharacter(char.id)}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--crimson)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </section>

      {/* Compendium */}
      <section className="codex-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              Compendium ({compendium.length})
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              {activeCharacter
                ? `Attach spells, weapons, magic items, feats, or creatures directly to ${activeCharacter.name}.`
                : 'Create or import a character to attach compendium entries.'}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={compSearch}
              onChange={(e) => {
                setCompSearch(e.target.value);
                setVisibleCompCount(COMPENDIUM_PAGE_SIZE);
              }}
              placeholder="Search compendium..."
              className="codex-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {COMPENDIUM_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCompCategory(cat);
                  setVisibleCompCount(COMPENDIUM_PAGE_SIZE);
                }}
                className={`min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 border ${
                  compCategory === cat
                    ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]'
                    : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Filter compendium by source"
              value={compSource}
              onChange={(e) => {
                setCompSource(e.target.value as CompendiumSourceFilter);
                setVisibleCompCount(COMPENDIUM_PAGE_SIZE);
              }}
              className="codex-input min-h-[32px] px-2.5 py-1 text-xs"
            >
              <option value="all">All Sources</option>
              <option value="srd">SRD 5.2</option>
              <option value="core2024">Core 2024</option>
              <option value="custom">Custom / Imported</option>
            </select>

            {compCategory === 'Spells' && (
              <select
                aria-label="Filter spells by level"
                value={compSpellLevel === 'all' ? 'all' : String(compSpellLevel)}
                onChange={(e) => {
                  setCompSpellLevel(e.target.value === 'all' ? 'all' : Number(e.target.value));
                  setVisibleCompCount(COMPENDIUM_PAGE_SIZE);
                }}
                className="codex-input min-h-[32px] px-2.5 py-1 text-xs"
              >
                <option value="all">All Levels</option>
                <option value="0">Cantrip</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                  <option key={lvl} value={String(lvl)}>
                    Level {lvl}
                  </option>
                ))}
              </select>
            )}

            {compCategory === 'Monsters' && (
              <select
                aria-label="Filter monsters by CR"
                value={compCrBand}
                onChange={(e) => {
                  setCompCrBand(e.target.value as CompendiumCrFilter);
                  setVisibleCompCount(COMPENDIUM_PAGE_SIZE);
                }}
                className="codex-input min-h-[32px] px-2.5 py-1 text-xs"
              >
                <option value="all">All CR</option>
                <option value="0-1">CR 0–1</option>
                <option value="2-4">CR 2–4</option>
                <option value="5-10">CR 5–10</option>
                <option value="11+">CR 11+</option>
              </select>
            )}

            {compCategory === 'Classes' && (
              <select
                aria-label="Filter base classes or subclasses"
                value={compClassKind}
                onChange={(e) => {
                  setCompClassKind(e.target.value as CompendiumClassFilter);
                  setVisibleCompCount(COMPENDIUM_PAGE_SIZE);
                }}
                className="codex-input min-h-[32px] px-2.5 py-1 text-xs"
              >
                <option value="all">Classes &amp; Subclasses</option>
                <option value="base">Base Classes</option>
                <option value="subclass">Subclasses</option>
              </select>
            )}
          </div>
        </div>

        {filteredComp.length === 0 ? (
          <p className="text-sm text-[var(--muted)] py-8 text-center">
            No compendium entries match your search.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)] max-h-[420px] overflow-y-auto pr-1">
            {visibleComp.map((entry) => {
              const canAttach = Boolean(
                entry.spellData ||
                  entry.itemData ||
                  entry.featureData ||
                  entry.attackData ||
                  isCompendiumCreatureEntry(entry)
              );
              const isSubclass = isSubclassEntry(entry);
              return (
                <div
                  key={entry.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => setInspectEntry(entry)}
                    className="min-w-0 flex-1 text-left hover:opacity-85"
                  >
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-medium text-sm text-[var(--text)]">{entry.name}</span>
                      {isSubclass && (
                        <span className="font-mono text-[10px] uppercase tracking-wide text-[var(--primary)]">
                          Subclass
                        </span>
                      )}
                      <span className="text-xs text-[var(--muted)]">
                        {entry.category} · {entry.subtitle} · {entry.source}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--muted)] mt-1 line-clamp-2">{entry.summary}</p>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    {canAttach && activeCharacter && (
                      <button
                        type="button"
                        onClick={() => onAttachEntry(entry)}
                        className="codex-btn-ghost min-h-[32px] px-3 py-1.5 text-xs font-medium text-[var(--primary)] hover:border-[var(--primary)] whitespace-nowrap"
                      >
                        + Attach
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInspectEntry(entry)}
                      className="min-h-[32px] text-xs text-[var(--muted)] hover:text-[var(--text)] px-2.5 py-1"
                    >
                      Details
                    </button>
                  </div>
                </div>
              );
            })}
            {remainingCompCount > 0 && (
              <div className="py-3 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCompCount((c) => c + COMPENDIUM_PAGE_SIZE)}
                  className="codex-btn-ghost px-4 py-2 text-xs font-medium text-[var(--primary)]"
                >
                  Show more ({remainingCompCount} remaining)
                </button>
              </div>
            )}
          </div>
        )}
        <p className="text-[11px] text-[var(--muted)] pt-1 border-t border-[var(--border)]">
          Showing {visibleComp.length} of {filteredComp.length} matching entries · {SRD_ATTRIBUTION}
        </p>
      </section>

      {/* Import & Export */}
      <section className="codex-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              Import &amp; Export
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Auto-detects Fight Club 5e XML and Character Craft 5.5e JSON. Use{' '}
              <strong className="text-[var(--text)]">Export JSON</strong> for full backups; XML omits
              skills, slots, resources, and conditions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!activeCharacter}
              onClick={handleExportXml}
              className="codex-btn-ghost px-3 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" /> Export XML
            </button>
            <button
              type="button"
              disabled={!activeCharacter}
              onClick={handleExportJson}
              className="codex-btn-ghost px-3 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xml,.json,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="codex-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" /> Upload File
            </button>
            <span className="text-[var(--muted)] ml-1">Load sample:</span>
            <button
              type="button"
              onClick={() => handleAnalyze(SAMPLE_FC_CHARACTER_XML)}
              className="text-[var(--primary)] hover:underline"
            >
              Fight Club Hero XML
            </button>
            <button
              type="button"
              onClick={() => handleAnalyze(SAMPLE_FC_COMPENDIUM_XML)}
              className="text-[var(--primary)] hover:underline"
            >
              Compendium XML
            </button>
            <button
              type="button"
              onClick={() => handleAnalyze(SAMPLE_CC_CHARACTER_JSON)}
              className="text-[var(--tertiary)] hover:underline"
            >
              Character Craft JSON
            </button>
            <button
              type="button"
              onClick={() => handleAnalyze(SAMPLE_CC_COMPENDIUM_JSON)}
              className="text-[var(--tertiary)] hover:underline"
            >
              Homebrew JSON
            </button>
          </div>

          {loadedFileInfo && (
            <div className="codex-elevated px-3 py-2 text-xs flex items-center justify-between gap-2">
              <span className="text-[var(--text)] truncate">
                Loaded <strong>{loadedFileInfo.name}</strong>{' '}
                <span className="font-mono text-[var(--muted)]">
                  ({Math.max(1, Math.round(loadedFileInfo.sizeBytes / 1024))} KB)
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setImportText('');
                  setLoadedFileInfo(null);
                  setPreview(null);
                }}
                className="text-[var(--muted)] hover:text-[var(--text)] shrink-0"
              >
                Clear
              </button>
            </div>
          )}

          <textarea
            rows={7}
            value={importText}
            onChange={(e) => handleAnalyze(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (pasted.length > LARGE_TEXT_THRESHOLD) {
                e.preventDefault();
                handleAnalyze(pasted, { name: 'Pasted XML/JSON', sizeBytes: pasted.length });
              }
            }}
            placeholder="Paste Fight Club 5e XML, Game Master 5e XML (<characters><pc>), or Character Craft 5.5e JSON here..."
            className="codex-input w-full px-3 py-2.5 font-mono text-xs leading-relaxed"
          />

          {preview && (
            <div className="codex-elevated p-4 space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-[var(--muted)]">Detected format: </span>
                  <span className="font-medium text-[var(--text)]">{preview.formatLabel}</span>
                </div>
                {(importText || loadedFileInfo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setImportText('');
                      setLoadedFileInfo(null);
                      setPreview(null);
                    }}
                    className="text-xs text-[var(--muted)] hover:text-[var(--text)]"
                  >
                    Clear
                  </button>
                )}
              </div>

              {preview.error ? (
                <p className="text-xs text-[var(--crimson)]">{preview.error}</p>
              ) : (
                <>
                  <div className="text-xs text-[var(--muted)] space-y-2">
                    {preview.characters.length > 0 && (
                      <div className="space-y-1.5">
                        <div>
                          Ready to import{' '}
                          <strong className="text-[var(--text)]">
                            {preview.characters.length} character(s)
                          </strong>
                          :
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {preview.characters.map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]/50 px-2.5 py-1.5"
                            >
                              <CharacterAvatar
                                name={c.name}
                                portraitUrl={c.portraitUrl}
                                sizeClass="w-7 h-7 text-xs"
                              />
                              <span className="text-[var(--text)]">
                                {c.name}{' '}
                                <span className="text-[var(--muted)]">
                                  (Lvl {c.level} {formatClassesSummary(getCharacterClasses(c))})
                                </span>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {preview.compendiumEntries.length > 0 && (
                      <div>
                        Ready to import{' '}
                        <strong className="text-[var(--text)]">
                          {preview.compendiumEntries.length} compendium entries
                        </strong>
                        : {preview.compendiumEntries.map((e) => e.name).join(', ')}
                      </div>
                    )}
                  </div>

                  {preview.warnings.length > 0 && (
                    <div className="space-y-1 text-xs text-[var(--amber)]">
                      {preview.warnings.map((w, i) => (
                        <div key={i} className="flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{w}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    disabled={
                      preview.characters.length === 0 && preview.compendiumEntries.length === 0
                    }
                    className="codex-btn-primary px-4 py-2 text-xs disabled:opacity-40"
                  >
                    Confirm Import
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Compendium Entry Detail Modal */}
      {inspectEntry && (
        <Modal
          open
          onClose={() => setInspectEntry(null)}
          title={inspectEntry.name}
          subtitle={`${inspectEntry.category} · ${inspectEntry.subtitle} · ${inspectEntry.source}`}
          footer={
            <>
              <button
                type="button"
                onClick={() => setInspectEntry(null)}
                className="codex-btn-ghost px-4 py-2 text-sm"
              >
                Close
              </button>
              {activeCharacter &&
                (inspectEntry.spellData ||
                  inspectEntry.itemData ||
                  inspectEntry.featureData ||
                  inspectEntry.attackData ||
                  isCompendiumCreatureEntry(inspectEntry)) && (
                  <button
                    type="button"
                    onClick={() => {
                      onAttachEntry(inspectEntry);
                      setInspectEntry(null);
                    }}
                    className="codex-btn-primary px-4 py-2 text-sm"
                  >
                    Attach to {activeCharacter.name}
                  </button>
                )}
            </>
          }
        >
          <div className="space-y-4 text-sm">
            <p className="text-[var(--text)] leading-relaxed">{inspectEntry.summary}</p>
            {inspectEntry.stats && (
              <div className="codex-elevated p-3.5 divide-y divide-[var(--border)]">
                {Object.entries(inspectEntry.stats).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-4 py-1.5 text-xs">
                    <span className="text-[var(--muted)]">{k}</span>
                    <span className="font-mono text-[var(--text)] text-right">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Confirm Remove All Characters Modal */}
      <Modal
        open={confirmRemoveAllOpen}
        onClose={() => setConfirmRemoveAllOpen(false)}
        title="Remove All Characters?"
        subtitle="Clears your local character roster"
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmRemoveAllOpen(false)}
              className="codex-btn-ghost px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmRemoveAllOpen(false);
                onRemoveAllCharacters();
              }}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--crimson)] text-white hover:opacity-90 transition-opacity"
            >
              Remove All Characters
            </button>
          </>
        }
      >
        <p className="text-sm text-[var(--muted)] leading-relaxed">
          This removes all{' '}
          <strong className="text-[var(--text)]">{characters.length} character(s)</strong> from
          local browser storage. Your Library Compendium and dice history stay untouched. Export
          JSON first if you want a backup.
        </p>
      </Modal>
    </div>
  );
}
