import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  BookOpen,
  Moon,
  PawPrint,
  ScrollText,
  Sparkles,
  Sun,
  Swords,
} from 'lucide-react';
import type {
  Character,
  ClassEntry,
  CompendiumEntry,
  DiceRollResult,
  ImportPreview,
  NavTab,
  RollMode,
} from './types/dnd';
import {
  applyLongRest,
  applyShortRest,
  createEmptyCharacter,
  getExhaustionD20Penalty,
  getHeroicInspirationCount,
  spendHeroicInspiration,
} from './engine/rules';
import { getCharacterClasses, normalizeCharacter } from './engine/multiclass';
import { applyCompanionsLongRest } from './engine/companions';
import {
  applyImportPreview,
  attachCompendiumEntry,
  buildRerollFormula,
  deleteCharacterFromRoster,
  duplicateCharacter,
} from './engine/characterService';
import { rollD20Check, rollExpression } from './engine/dice';
import {
  getRosterCleared,
  getSavedActiveId,
  getSavedTheme,
  loadCharacters,
  loadCompendium,
  loadRollHistory,
  saveCharacters,
  saveCompendium,
  saveRollHistory,
  setRosterCleared,
  setSavedActiveId,
  setSavedTheme,
} from './engine/storage';
import { STARTER_CHARACTERS } from './data/starters';
import { DEFAULT_COMPENDIUM } from './data/compendium';
import { loadSrdCompendium, mergeCompendiumWithSrd } from './data/srdCompendium';
import { CharacterAvatar, GrimoireCrest } from './components/GrimoireCrest';
import { DiceTrayDrawer, FloatingDiceButton, RollBanner } from './components/DiceTray';
import { CharacterModal } from './components/CharacterModal';
import { CharacterWizardModal } from './components/CharacterWizardModal';
import { LevelUpModal } from './components/LevelUpModal';
import { RestModal } from './components/RestModal';
import { SheetTab } from './components/SheetTab';
import { CombatTab } from './components/CombatTab';
import { SpellsTab } from './components/SpellsTab';
import { GearTab } from './components/GearTab';
import { CompanionsTab } from './components/CompanionsTab';
import { LibraryTab } from './components/LibraryTab';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof ScrollText }[] = [
  { id: 'sheet', label: 'Sheet', icon: ScrollText },
  { id: 'combat', label: 'Combat', icon: Swords },
  { id: 'spells', label: 'Spells', icon: Sparkles },
  { id: 'gear', label: 'Gear', icon: Backpack },
  { id: 'companions', label: 'Companions', icon: PawPrint },
  { id: 'library', label: 'Library', icon: BookOpen },
];

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => getSavedTheme());
  const [activeTab, setActiveTab] = useState<NavTab>('sheet');

  const [characters, setCharacters] = useState<Character[]>(STARTER_CHARACTERS);
  const [activeId, setActiveId] = useState<string>(STARTER_CHARACTERS[0].id);
  const [userCompendium, setUserCompendium] = useState<CompendiumEntry[]>(DEFAULT_COMPENDIUM);
  const [srdCompendium, setSrdCompendium] = useState<CompendiumEntry[]>([]);
  const [rollHistory, setRollHistory] = useState<DiceRollResult[]>([]);

  const compendium = useMemo(
    () => mergeCompendiumWithSrd(userCompendium, srdCompendium),
    [userCompendium, srdCompendium]
  );

  const [rollMode, setRollMode] = useState<RollMode>('normal');
  const [applyExhaustionToRolls, setApplyExhaustionToRolls] = useState(true);
  const [diceTrayOpen, setDiceTrayOpen] = useState(false);
  const [bannerRoll, setBannerRoll] = useState<DiceRollResult | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [charModal, setCharModal] = useState<{ open: boolean; mode: 'create' | 'edit' }>({
    open: false,
    mode: 'edit',
  });
  const [wizardOpen, setWizardOpen] = useState(false);
  const [levelUpState, setLevelUpState] = useState<{
    open: boolean;
    presetClasses?: ClassEntry[];
  }>({ open: false });
  const [restModal, setRestModal] = useState<'short' | 'long' | null>(null);

  // Sync theme class on documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    setSavedTheme(theme);
  }, [theme]);

  // Hydrate persisted data from IndexedDB
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [storedChars, storedComp, storedHistory] = await Promise.all([
          loadCharacters(),
          loadCompendium(),
          loadRollHistory(),
        ]);
        if (!active) return;
        if (storedChars && storedChars.length > 0) {
          const normalized = storedChars.map(normalizeCharacter);
          setCharacters(normalized);
          setRosterCleared(false);
          const savedId = getSavedActiveId();
          if (savedId && normalized.some((c) => c.id === savedId)) {
            setActiveId(savedId);
          } else {
            setActiveId(normalized[0].id);
          }
        } else if (getRosterCleared()) {
          setCharacters([]);
          setActiveId('');
          setActiveTab('library');
        }
        if (storedComp && storedComp.length > 0) {
          const defaultById = new Map(DEFAULT_COMPENDIUM.map((e) => [e.id, e]));
          const enriched = storedComp.map((entry) => {
            const def = defaultById.get(entry.id);
            if (def?.companionData && !entry.companionData) {
              return { ...entry, companionData: def.companionData };
            }
            return entry;
          });
          const existingIds = new Set(enriched.map((e) => e.id));
          const missingDefaults = DEFAULT_COMPENDIUM.filter((e) => !existingIds.has(e.id));
          // Filter out any legacy persisted SRD entries so the built-in SRD stays read-only & compact
          const cleaned = enriched.filter((e) => !e.id.startsWith('srd-'));
          setUserCompendium(missingDefaults.length > 0 ? [...cleaned, ...missingDefaults] : cleaned);
        }
        if (storedHistory.length > 0) {
          setRollHistory(storedHistory);
        }
      } catch {
        if (active) {
          notify('Could not restore saved browser data — loaded starter sheet instead.');
        }
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist character changes (debounced to avoid rewriting IndexedDB on every keystroke)
  const latestCharactersRef = useRef<Character[]>(characters);
  const saveCharactersTimerRef = useRef<number | null>(null);
  latestCharactersRef.current = characters;

  useEffect(() => {
    if (!hydrated) return;
    if (saveCharactersTimerRef.current) {
      window.clearTimeout(saveCharactersTimerRef.current);
    }
    saveCharactersTimerRef.current = window.setTimeout(() => {
      saveCharactersTimerRef.current = null;
      setRosterCleared(latestCharactersRef.current.length === 0);
      void saveCharacters(latestCharactersRef.current);
    }, 250);
    return () => {
      if (saveCharactersTimerRef.current) {
        window.clearTimeout(saveCharactersTimerRef.current);
        saveCharactersTimerRef.current = null;
      }
    };
  }, [characters, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const flushCharacters = () => {
      if (saveCharactersTimerRef.current) {
        window.clearTimeout(saveCharactersTimerRef.current);
        saveCharactersTimerRef.current = null;
        void saveCharacters(latestCharactersRef.current);
      }
    };
    window.addEventListener('pagehide', flushCharacters);
    window.addEventListener('beforeunload', flushCharacters);
    return () => {
      window.removeEventListener('pagehide', flushCharacters);
      window.removeEventListener('beforeunload', flushCharacters);
    };
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    setSavedActiveId(activeId);
  }, [activeId, hydrated]);

  useEffect(() => {
    let active = true;
    void loadSrdCompendium()
      .then((entries) => {
        if (active) setSrdCompendium(entries);
      })
      .catch(() => {
        if (active) {
          notify('Built-in SRD 5.2 compendium failed to load. Check your connection and reload.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void saveCompendium(userCompendium);
  }, [userCompendium, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void saveRollHistory(rollHistory);
  }, [rollHistory, hydrated]);

  const activeCharacter = useMemo<Character | null>(
    () => characters.find((c) => c.id === activeId) ?? characters[0] ?? null,
    [characters, activeId]
  );

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const recordRoll = useCallback((result: DiceRollResult) => {
    setRollHistory((prev) => [result, ...prev].slice(0, 60));
    setBannerRoll(result);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBannerRoll(null), 4800);
  }, []);

  const handleRollCheck = useCallback(
    (label: string, modifier: number) => {
      const exh = applyExhaustionToRolls ? (activeCharacter?.exhaustion ?? 0) : 0;
      const res = rollD20Check(label, modifier, { mode: rollMode, exhaustion: exh });
      recordRoll(res);
    },
    [activeCharacter?.exhaustion, applyExhaustionToRolls, rollMode, recordRoll]
  );

  const handleRollFormula = useCallback(
    (formula: string, label?: string) => {
      const isD20 = /(?:^|[^\d])1?d20(?![\d])/i.test(formula) && !/kh|kl/i.test(formula);
      const exh =
        isD20 && applyExhaustionToRolls
          ? getExhaustionD20Penalty(activeCharacter?.exhaustion ?? 0)
          : 0;
      const res = rollExpression(formula, {
        label,
        mode: isD20 ? rollMode : 'normal',
        exhaustionPenalty: exh,
      });
      if (res) recordRoll(res);
    },
    [activeCharacter?.exhaustion, applyExhaustionToRolls, rollMode, recordRoll]
  );

  const updateActiveCharacter = useCallback((updated: Character) => {
    setCharacters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }, []);

  const handleSpendInspirationReroll = useCallback(
    (roll: DiceRollResult) => {
      if (!activeCharacter) return;
      const current = getHeroicInspirationCount(activeCharacter);
      if (current <= 0) return;
      const formula = buildRerollFormula(roll);
      const label = roll.label.endsWith('(Insp)') ? roll.label : `${roll.label} (Insp)`;
      const res = rollExpression(formula, {
        label,
        mode: roll.mode,
        exhaustionPenalty: roll.exhaustionPenalty,
      });
      if (!res) return;
      const spent = spendHeroicInspiration(activeCharacter);
      const remaining = getHeroicInspirationCount(spent);
      updateActiveCharacter(spent);
      recordRoll(res);
      notify(`Spent 1 Heroic Inspiration to reroll (${remaining} left).`);
    },
    [activeCharacter, updateActiveCharacter, recordRoll, notify]
  );

  const handleSaveCharacterModal = (saved: Character) => {
    if (charModal.mode === 'create') {
      setCharacters((prev) => [saved, ...prev]);
      setActiveId(saved.id);
      setActiveTab('sheet');
      notify(`Created ${saved.name}.`);
    } else {
      updateActiveCharacter(saved);
      notify(`Saved ${saved.name}.`);
    }
  };

  const handleDuplicateCharacter = (source: Character) => {
    const copy = duplicateCharacter(source);
    setCharacters((prev) => [...prev, copy]);
    notify(`Duplicated ${source.name}.`);
  };

  const handleRemoveAllCharacters = () => {
    if (saveCharactersTimerRef.current) {
      window.clearTimeout(saveCharactersTimerRef.current);
      saveCharactersTimerRef.current = null;
    }
    setRosterCleared(true);
    setCharacters([]);
    setActiveId('');
    setActiveTab('library');
    setRestModal(null);
    setLevelUpState({ open: false });
    setCharModal((m) => ({ ...m, open: false }));
    void saveCharacters([]);
    notify('All characters removed from roster.');
  };

  const handleDeleteCharacter = (id: string) => {
    const result = deleteCharacterFromRoster(characters, activeId, id);
    if (!result.deleted) return;
    if (result.characters.length === 0) {
      handleRemoveAllCharacters();
      return;
    }
    setCharacters(result.characters);
    setActiveId(result.activeId);
    notify('Character removed from roster.');
  };

  const handleAttachEntry = (entry: CompendiumEntry) => {
    if (!activeCharacter) return;
    const { character: next, attachedTo } = attachCompendiumEntry(activeCharacter, entry);
    if (attachedTo.length > 0) {
      updateActiveCharacter(next);
      notify(`Attached ${entry.name} to ${activeCharacter.name} (${attachedTo.join(', ')}).`);
    }
  };

  const handleImportConfirm = (preview: ImportPreview) => {
    const result = applyImportPreview(characters, userCompendium, activeId, preview);
    if (preview.characters.length > 0) setRosterCleared(false);
    setCharacters(result.characters);
    setUserCompendium(result.compendium);
    setActiveId(result.activeId);
    if (preview.characters.length > 0) {
      if (result.switchToSheet) setActiveTab('sheet');
      notify(`Imported ${preview.characters.length} character(s).`);
    }
    if (preview.compendiumEntries.length > 0) {
      notify(`Added ${preview.compendiumEntries.length} entries to Compendium.`);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col md:flex-row">
      {/* Desktop / Tablet Left Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-68 shrink-0 bg-[var(--surface)] border-r border-[var(--border)] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-[var(--border)] flex items-center gap-3">
          <GrimoireCrest className="w-7 h-7 text-[var(--primary)] shrink-0" />
          <span className="font-display text-xl font-semibold tracking-wide text-[var(--text)] whitespace-nowrap">
            Grimoire
          </span>
        </div>

        {/* Active Character Quick Card */}
        <button
          type="button"
          onClick={() => setActiveTab('library')}
          className="mx-3 mt-4 p-3 rounded-xl border border-[var(--border)] bg-[var(--elevated)]/60 hover:border-[var(--primary)] transition-colors flex items-center gap-3 text-left"
        >
          {activeCharacter ? (
            <>
              <CharacterAvatar
                name={activeCharacter.name}
                portraitUrl={activeCharacter.portraitUrl}
                sizeClass="w-10 h-10"
              />
              <div className="min-w-0 flex-1">
                <div className="font-medium text-sm text-[var(--text)] truncate">
                  {activeCharacter.name}
                </div>
                <div className="font-mono text-[11px] text-[var(--muted)] tabular-nums truncate">
                  Lvl {activeCharacter.level}{' '}
                  {getCharacterClasses(activeCharacter)
                    .map((c) => c.name)
                    .join(' / ')}{' '}
                  · HP {activeCharacter.hp.current}/{activeCharacter.hp.max}
                </div>
              </div>
            </>
          ) : (
            <div className="min-w-0 flex-1 py-0.5">
              <div className="font-medium text-sm text-[var(--text)] truncate">
                No active character
              </div>
              <div className="text-[11px] text-[var(--muted)] truncate">
                Create or import in Library
              </div>
            </div>
          )}
        </button>

        {/* Primary Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`w-full min-h-[44px] px-3.5 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--primary)]/15 text-[var(--primary)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Theme Toggle */}
        <div className="p-4 border-t border-[var(--border)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="w-full min-h-[40px] px-3 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] flex items-center justify-between text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] transition-colors"
          >
            <span>{theme === 'dark' ? 'Dark Codex' : 'Light Parchment'}</span>
            {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="md:hidden sticky top-0 z-30 h-13 px-4 bg-[var(--surface)]/95 backdrop-blur-md border-b border-[var(--border)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <GrimoireCrest className="w-5 h-5 text-[var(--primary)] shrink-0" />
          <span className="font-display text-base font-semibold tracking-wide whitespace-nowrap">
            Grimoire
          </span>
        </div>
        <button
          type="button"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-label="Toggle theme"
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--text)]"
        >
          {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 pb-28 md:pb-12 max-w-6xl w-full mx-auto">
        {activeTab !== 'library' && !activeCharacter && (
          <section className="codex-card p-8 text-center space-y-4 max-w-lg mx-auto mt-8">
            <h1 className="font-display text-xl font-semibold text-[var(--text)]">
              No characters yet
            </h1>
            <p className="text-sm text-[var(--muted)]">
              Your character roster is empty. Create a new character, import one from the Library,
              or restore the starter sheet.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setWizardOpen(true)}
                className="codex-btn-primary px-4 py-2 text-xs font-medium"
              >
                New Character
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className="codex-btn-ghost px-4 py-2 text-xs font-medium"
              >
                Open Library
              </button>
              <button
                type="button"
                onClick={() => {
                  const starter = structuredClone(STARTER_CHARACTERS[0]);
                  setRosterCleared(false);
                  setCharacters([starter]);
                  setActiveId(starter.id);
                  setActiveTab('sheet');
                  notify(`Restored ${starter.name}.`);
                }}
                className="codex-btn-ghost px-4 py-2 text-xs font-medium"
              >
                Restore Starter
              </button>
            </div>
          </section>
        )}
        {activeTab === 'sheet' && activeCharacter && (
          <SheetTab
            character={activeCharacter}
            onChange={updateActiveCharacter}
            onRollCheck={handleRollCheck}
            onEditProfile={() => setCharModal({ open: true, mode: 'edit' })}
            onLevelUp={() => setLevelUpState({ open: true })}
            onOpenRest={(type) => setRestModal(type)}
          />
        )}
        {activeTab === 'combat' && activeCharacter && (
          <CombatTab
            character={activeCharacter}
            compendium={compendium}
            onChange={updateActiveCharacter}
            onRollCheck={handleRollCheck}
            onRollFormula={handleRollFormula}
            onNotify={notify}
          />
        )}
        {activeTab === 'spells' && activeCharacter && (
          <SpellsTab
            character={activeCharacter}
            onChange={updateActiveCharacter}
            onRollCheck={handleRollCheck}
            onRollFormula={handleRollFormula}
          />
        )}
        {activeTab === 'gear' && activeCharacter && (
          <GearTab
            character={activeCharacter}
            onChange={updateActiveCharacter}
            onNotify={notify}
          />
        )}
        {activeTab === 'companions' && activeCharacter && (
          <CompanionsTab
            character={activeCharacter}
            compendium={compendium}
            onChange={updateActiveCharacter}
            onSaveToCompendium={(entry) => {
              setUserCompendium((prev) => {
                const exists = prev.some(
                  (e) =>
                    e.id === entry.id ||
                    (e.category === 'Monsters' &&
                      e.source === entry.source &&
                      e.name.toLowerCase() === entry.name.toLowerCase())
                );
                if (exists) {
                  return prev.map((e) =>
                    e.id === entry.id ||
                    (e.category === 'Monsters' &&
                      e.source === entry.source &&
                      e.name.toLowerCase() === entry.name.toLowerCase())
                      ? { ...entry, id: e.id }
                      : e
                  );
                }
                return [entry, ...prev];
              });
              notify(`Saved ${entry.name} to Library Compendium.`);
            }}
            onRollCheck={handleRollCheck}
            onRollFormula={handleRollFormula}
            onNotify={notify}
          />
        )}
        {activeTab === 'library' && (
          <LibraryTab
            characters={characters}
            activeCharacter={activeCharacter}
            compendium={compendium}
            theme={theme}
            onToggleTheme={setTheme}
            onSwitchCharacter={(id) => {
              setActiveId(id);
              setActiveTab('sheet');
            }}
            onCreateCharacter={() => setWizardOpen(true)}
            onDuplicateCharacter={handleDuplicateCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            onRemoveAllCharacters={handleRemoveAllCharacters}
            onAttachEntry={handleAttachEntry}
            onImportConfirm={handleImportConfirm}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--surface)]/95 backdrop-blur-md border-t border-[var(--border)] grid grid-cols-6 h-16 pb-safe"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors px-0.5 min-w-0 ${
                active ? 'text-[var(--primary)]' : 'text-[var(--muted)]'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Roll Result Banner, Floating Dice Button & Slide-Up Dice Tray */}
      <RollBanner
        roll={bannerRoll}
        onDismiss={() => setBannerRoll(null)}
        onOpenTray={() => {
          setBannerRoll(null);
          setDiceTrayOpen(true);
        }}
        heroicInspirationCount={activeCharacter ? getHeroicInspirationCount(activeCharacter) : 0}
        onSpendInspirationReroll={handleSpendInspirationReroll}
      />
      <FloatingDiceButton onClick={() => setDiceTrayOpen(true)} />
      <DiceTrayDrawer
        open={diceTrayOpen}
        onClose={() => setDiceTrayOpen(false)}
        mode={rollMode}
        onModeChange={setRollMode}
        exhaustion={activeCharacter?.exhaustion ?? 0}
        applyExhaustion={applyExhaustionToRolls}
        onToggleExhaustion={() => setApplyExhaustionToRolls((v) => !v)}
        history={rollHistory}
        onRollFormula={handleRollFormula}
        onClearHistory={() => setRollHistory([])}
      />

      {/* Modals */}
      <CharacterWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onSwitchToQuickEdit={() => {
          setWizardOpen(false);
          setCharModal({ open: true, mode: 'create' });
        }}
        onCreate={(created) => {
          setRosterCleared(false);
          setCharacters((prev) => [created, ...prev]);
          setActiveId(created.id);
          setActiveTab('sheet');
          notify(`Created ${created.name}.`);
        }}
      />
      {activeCharacter && (
        <LevelUpModal
          open={levelUpState.open}
          character={activeCharacter}
          presetClasses={levelUpState.presetClasses}
          onClose={() => setLevelUpState({ open: false })}
          onApply={(updated, summary) => {
            updateActiveCharacter(updated);
            notify(summary);
          }}
        />
      )}
      <CharacterModal
        open={charModal.open && (charModal.mode === 'create' || Boolean(activeCharacter))}
        mode={charModal.mode}
        initial={
          charModal.mode === 'create' || !activeCharacter
            ? createEmptyCharacter({ name: 'New Adventurer' })
            : activeCharacter
        }
        compendium={compendium}
        onClose={() => setCharModal((m) => ({ ...m, open: false }))}
        onSave={(saved) => {
          if (charModal.mode === 'create') setRosterCleared(false);
          handleSaveCharacterModal(saved);
        }}
        onSwitchToWizard={() => {
          setCharModal((m) => ({ ...m, open: false }));
          setWizardOpen(true);
        }}
        onOpenLevelUp={(nextClasses) => setLevelUpState({ open: true, presetClasses: nextClasses })}
        onNotify={notify}
      />
      {activeCharacter && (
        <RestModal
          type={restModal}
          character={activeCharacter}
          onClose={() => setRestModal(null)}
          onConfirmShortRest={(spent, healed, summary, spentByDie) => {
            updateActiveCharacter(
              applyShortRest(activeCharacter, spent, healed, undefined, spentByDie)
            );
            notify(summary);
          }}
          onConfirmLongRest={() => {
            if (activeCharacter.hp.current <= 0) {
              notify('Cannot take a Long Rest at 0 HP (2024 PHB requires at least 1 HP).');
              return;
            }
            const prevInsp = getHeroicInspirationCount(activeCharacter);
            const baseRested = applyLongRest(activeCharacter);
            const { companions: healedCompanions, healedCount } =
              applyCompanionsLongRest(baseRested);
            const rested = { ...baseRested, companions: healedCompanions };
            const nextInsp = getHeroicInspirationCount(rested);
            updateActiveCharacter(rested);
            const extras: string[] = [];
            if (nextInsp > prevInsp) extras.push(`+1 Heroic Insp (${nextInsp})`);
            if (healedCount > 0) extras.push(`${healedCount} companion(s) healed`);
            notify(
              extras.length > 0
                ? `Long Rest complete: HP, Hit Dice, slots, resources restored · ${extras.join(' · ')}.`
                : 'Long Rest complete: HP, all Hit Dice, slots, and resources restored.'
            );
          }}
        />
      )}

      {/* Subtle Toast Notice */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[var(--elevated)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text)] shadow-xl max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
