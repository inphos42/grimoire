import { useEffect, useState } from 'react';
import { AlertTriangle, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { AbilityKey, Character, ClassEntry, CompendiumEntry } from '../types/dnd';
import {
  getHeroicInspirationMax,
  getProficiencyBonus,
  setHeroicInspirationMax,
} from '../engine/rules';
import { hasLevelIncrease } from '../engine/creation';
import {
  checkMulticlassPrerequisites,
  computeHitDicePools,
  CORE_CLASS_NAMES,
  createClassEntry,
  formatHitDiceSummary,
  getCharacterClasses,
  getDefaultSpellcastingAbility,
  getEffectiveCasterLevel,
  getTotalClassLevel,
  getWarlockLevel,
  getWarlockPactMagic,
  lookupClassRule,
  syncCharacterClasses,
} from '../engine/multiclass';
import { Modal } from './Modal';
import { CharacterAvatar } from './GrimoireCrest';
import { MissingFeaturesModal } from './MissingFeaturesModal';

const PORTRAIT_PRESETS = [
  { label: 'Aldric', url: `${import.meta.env.BASE_URL}src/assets/images/portrait_aldric_1798141195175.jpg` },
  { label: 'Lyra', url: `${import.meta.env.BASE_URL}src/assets/images/portrait_lyra_1798141194889.jpg` },
  { label: 'Torin', url: `${import.meta.env.BASE_URL}src/assets/images/portrait_torin_1798141195029.jpg` },
];

export function CharacterModal({
  open,
  mode,
  initial,
  compendium = [],
  onClose,
  onSave,
  onSwitchToWizard,
  onOpenLevelUp,
  onNotify,
}: {
  open: boolean;
  mode: 'create' | 'edit';
  initial: Character;
  compendium?: CompendiumEntry[];
  onClose: () => void;
  onSave: (updated: Character) => void;
  onSwitchToWizard?: () => void;
  onOpenLevelUp?: (nextClasses: ClassEntry[]) => void;
  onNotify?: (msg: string) => void;
}) {
  const [draft, setDraft] = useState<Character>(initial);
  const [draftClasses, setDraftClasses] = useState<ClassEntry[]>(() =>
    getCharacterClasses(initial)
  );
  const [autoCalcSlots, setAutoCalcSlots] = useState(false);
  const [missingOpen, setMissingOpen] = useState(false);

  useEffect(() => {
    if (open) {
      const initialClasses = getCharacterClasses(initial);
      setDraft(initial);
      setDraftClasses(initialClasses);
      setAutoCalcSlots(initialClasses.length > 1 || mode === 'create');
    } else {
      setMissingOpen(false);
    }
  }, [open, initial, mode]);

  const totalLevel = getTotalClassLevel(draftClasses);
  const pb = getProficiencyBonus(totalLevel);
  const previewPools = computeHitDicePools(draftClasses, draft.hitDicePools ?? [draft.hitDice]);
  const effectiveCasterLevel = getEffectiveCasterLevel(draftClasses);
  const warlockLevel = getWarlockLevel(draftClasses);
  const pactMagic = getWarlockPactMagic(warlockLevel);
  const prereqWarnings = checkMulticlassPrerequisites(draftClasses, draft.abilities);
  const levelIncreasedInEdit =
    mode === 'edit' && hasLevelIncrease(getCharacterClasses(initial), draftClasses);
  const duplicateClassNames = (() => {
    const seen = new Set<string>();
    const dupes = new Set<string>();
    for (const c of draftClasses) {
      const norm = c.name.trim().toLowerCase();
      if (!norm) continue;
      if (seen.has(norm)) dupes.add(c.name.trim());
      else seen.add(norm);
    }
    return Array.from(dupes);
  })();

  const updateClassRow = (id: string, patch: Partial<ClassEntry>) => {
    setDraftClasses((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, ...patch };
        if (patch.name !== undefined) {
          const rule = lookupClassRule(patch.name);
          if (rule) {
            next.hitDie = rule.hitDie;
            next.spellcastingAbility = rule.spellcastingAbility;
          }
        }
        return next;
      })
    );
  };

  const handleAddClass = () => {
    const used = new Set(draftClasses.map((c) => c.name.trim().toLowerCase()));
    const suggestion = CORE_CLASS_NAMES.find((n) => !used.has(n.toLowerCase())) ?? 'Fighter';
    setDraftClasses((prev) => [...prev, createClassEntry(suggestion, 1)]);
    setAutoCalcSlots(true);
  };

  const handleRemoveClass = (id: string) => {
    setDraftClasses((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c.id !== id)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim() || duplicateClassNames.length > 0) return;
    const sanitizedClasses = draftClasses.map((c) => ({
      ...c,
      name: c.name.trim() || 'Fighter',
      subclass: c.subclass.trim(),
      level: Math.max(1, Math.min(20, Math.floor(c.level || 1))),
    }));
    const defaultCreateAbility =
      mode === 'create'
        ? sanitizedClasses.map((c) => getDefaultSpellcastingAbility(c)).find(Boolean)
        : undefined;
    const nextDraft = defaultCreateAbility
      ? {
          ...draft,
          spellcasting: { ...draft.spellcasting, ability: defaultCreateAbility },
        }
      : draft;
    const synced = syncCharacterClasses(
      {
        ...nextDraft,
        name: nextDraft.name.trim(),
        hp: {
          ...nextDraft.hp,
          max: Math.max(1, nextDraft.hp.max || 1),
          current: Math.min(Math.max(1, nextDraft.hp.max || 1), Math.max(0, nextDraft.hp.current)),
        },
        updatedAt: new Date().toISOString(),
      },
      sanitizedClasses,
      { autoApplySpellSlots: autoCalcSlots }
    );
    onSave(synced);
    onClose();
  };

  return (
    <>
    <Modal
      open={open}
      onClose={() => {
        if (!missingOpen) onClose();
      }}
      title={mode === 'create' ? 'New Character' : 'Edit Profile'}
      subtitle={`Total Level ${totalLevel} · Proficiency Bonus +${pb}`}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="codex-btn-ghost px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="submit"
            form="character-profile-form"
            disabled={duplicateClassNames.length > 0}
            className="codex-btn-primary px-4 py-2 text-sm disabled:opacity-40"
          >
            {mode === 'create' ? 'Create Character' : 'Save Changes'}
          </button>
        </>
      }
    >
      <form id="character-profile-form" onSubmit={handleSubmit} className="space-y-4">
        {mode === 'create' && onSwitchToWizard && (
          <div className="codex-elevated px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-[var(--muted)]">
              Quick Edit mode — want step-by-step guidance for 2024 species, backgrounds &amp; features?
            </span>
            <button
              type="button"
              onClick={onSwitchToWizard}
              className="text-[var(--primary)] font-medium hover:underline whitespace-nowrap"
            >
              Use Guided Wizard
            </button>
          </div>
        )}
        <div className="flex items-center gap-4">
          <CharacterAvatar name={draft.name || 'Hero'} portraitUrl={draft.portraitUrl} sizeClass="w-16 h-16" />
          <div className="flex-1 space-y-2">
            <label className="block text-xs text-[var(--muted)]">Portrait URL (optional)</label>
            <input
              type="text"
              value={draft.portraitUrl ?? ''}
              onChange={(e) => setDraft({ ...draft, portraitUrl: e.target.value })}
              placeholder="Leave blank for monogram crest"
              className="codex-input w-full px-3 py-1.5 text-sm"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--muted)]">Presets:</span>
              {PORTRAIT_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setDraft({ ...draft, portraitUrl: p.url })}
                  className="text-[var(--primary)] hover:underline"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDraft({ ...draft, portraitUrl: '' })}
                className="text-[var(--muted)] hover:text-[var(--text)]"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Character Name</span>
            <input
              required
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Species</span>
            <input
              type="text"
              value={draft.species}
              onChange={(e) => setDraft({ ...draft, species: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Background</span>
            <input
              type="text"
              value={draft.background}
              onChange={(e) => setDraft({ ...draft, background: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Alignment</span>
            <input
              type="text"
              value={draft.alignment}
              onChange={(e) => setDraft({ ...draft, alignment: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
        </div>

        {/* Classes & Multiclassing */}
        <section className="codex-elevated p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
                Classes &amp; Multiclass (2024 PHB)
              </h3>
              <p className="text-[11px] text-[var(--muted)] mt-0.5 font-mono tabular-nums">
                Total Lvl {totalLevel} · PB +{pb} · Hit Dice {formatHitDiceSummary(previewPools)}
                {effectiveCasterLevel > 0 ? ` · Caster Lvl ${effectiveCasterLevel}` : ''}
                {pactMagic.max > 0 ? ` · Pact ${pactMagic.max}×L${pactMagic.level}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddClass}
              className="codex-btn-ghost px-2.5 py-1.5 text-xs inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Class
            </button>
          </div>

          <datalist id="dnd-2024-classes">
            {CORE_CLASS_NAMES.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>

          {duplicateClassNames.length > 0 && (
            <div className="flex items-start gap-2 text-xs text-[var(--crimson)]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Duplicate class {duplicateClassNames.length === 1 ? 'name' : 'names'}:{' '}
                {duplicateClassNames.join(', ')}. Combine levels into a single row instead.
              </span>
            </div>
          )}

          <div className="space-y-2.5">
            {draftClasses.map((cls, idx) => (
              <div
                key={cls.id}
                className="grid grid-cols-12 gap-2 items-end pb-2.5 border-b border-[var(--border)] last:border-b-0 last:pb-0"
              >
                <label className="col-span-5 sm:col-span-3 block">
                  <span className="text-[11px] text-[var(--muted)]">
                    {idx === 0 ? 'Primary Class' : `Class ${idx + 1}`}
                  </span>
                  <input
                    type="text"
                    list="dnd-2024-classes"
                    value={cls.name}
                    onChange={(e) => updateClassRow(cls.id, { name: e.target.value })}
                    aria-label={`Class ${idx + 1} name`}
                    className="codex-input w-full px-2.5 py-1.5 text-sm mt-1"
                  />
                </label>
                <label className="col-span-7 sm:col-span-3 block">
                  <span className="text-[11px] text-[var(--muted)]">Subclass</span>
                  <input
                    type="text"
                    value={cls.subclass}
                    onChange={(e) => updateClassRow(cls.id, { subclass: e.target.value })}
                    placeholder="Optional"
                    aria-label={`Class ${idx + 1} subclass`}
                    className="codex-input w-full px-2.5 py-1.5 text-sm mt-1"
                  />
                </label>
                <label className="col-span-3 sm:col-span-2 block">
                  <span className="text-[11px] text-[var(--muted)]">Level</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={cls.level}
                    onChange={(e) =>
                      updateClassRow(cls.id, {
                        level: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                      })
                    }
                    aria-label={`Class ${idx + 1} level`}
                    className="codex-input w-full px-2 py-1.5 font-mono text-sm mt-1 tabular-nums"
                  />
                </label>
                <label className="col-span-3 sm:col-span-1 block">
                  <span className="text-[11px] text-[var(--muted)]">Die</span>
                  <select
                    value={cls.hitDie}
                    onChange={(e) =>
                      updateClassRow(cls.id, { hitDie: Number(e.target.value) })
                    }
                    aria-label={`Class ${idx + 1} hit die`}
                    className="codex-input w-full px-1 py-1.5 font-mono text-xs mt-1"
                  >
                    {[6, 8, 10, 12].map((d) => (
                      <option key={d} value={d}>
                        d{d}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="col-span-4 sm:col-span-2 block">
                  <span className="text-[11px] text-[var(--muted)]">Casting</span>
                  <select
                    value={cls.spellcastingAbility ?? ''}
                    onChange={(e) =>
                      updateClassRow(cls.id, {
                        spellcastingAbility: (e.target.value || undefined) as AbilityKey | undefined,
                      })
                    }
                    aria-label={`Class ${idx + 1} spellcasting ability`}
                    className="codex-input w-full px-1.5 py-1.5 font-mono text-xs mt-1"
                  >
                    <option value="">None</option>
                    <option value="int">INT</option>
                    <option value="wis">WIS</option>
                    <option value="cha">CHA</option>
                  </select>
                </label>
                <div className="col-span-2 sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={draftClasses.length <= 1}
                    aria-label={`Remove class ${idx + 1}`}
                    onClick={() => handleRemoveClass(cls.id)}
                    className="min-w-[32px] min-h-[34px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--crimson)] disabled:opacity-25"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {prereqWarnings.length > 0 && (
            <div className="pt-2 border-t border-[var(--border)] space-y-1 text-xs text-[var(--amber)]">
              {prereqWarnings.map((w, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-[var(--muted)] pt-1">
            <input
              type="checkbox"
              checked={autoCalcSlots}
              onChange={(e) => setAutoCalcSlots(e.target.checked)}
            />
            <span>Auto-calculate 2024 spell slots &amp; Pact Magic on save</span>
          </label>

          {levelIncreasedInEdit && onOpenLevelUp && (
            <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--text)]">
                Class level increased — preview HP, new features &amp; skills before applying?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLevelUp(draftClasses);
                }}
                className="text-[var(--primary)] font-medium hover:underline whitespace-nowrap"
              >
                Review New Features
              </button>
            </div>
          )}

          {mode === 'edit' && (
            <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--muted)]">
                Missing features from an import? Diff against the Compendium &amp; 2024 PHB.
              </span>
              <button
                type="button"
                onClick={() => setMissingOpen(true)}
                className="text-[var(--primary)] font-medium hover:underline whitespace-nowrap inline-flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" /> Find Missing Features
              </button>
            </div>
          )}
        </section>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Max HP</span>
            <input
              type="number"
              min={1}
              value={draft.hp.max}
              onChange={(e) => {
                const max = Math.max(1, Number(e.target.value) || 1);
                setDraft({ ...draft, hp: { ...draft.hp, max, current: Math.min(draft.hp.current, max) } });
              }}
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Base Speed (ft)</span>
            <input
              type="number"
              min={0}
              step={5}
              value={draft.baseSpeed}
              onChange={(e) => setDraft({ ...draft, baseSpeed: Math.max(0, Number(e.target.value) || 0) })}
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">XP</span>
            <input
              type="number"
              min={0}
              value={draft.xp}
              onChange={(e) => setDraft({ ...draft, xp: Math.max(0, Number(e.target.value) || 0) })}
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Init Bonus</span>
            <input
              type="number"
              value={draft.initiativeBonus}
              onChange={(e) => setDraft({ ...draft, initiativeBonus: Number(e.target.value) || 0 })}
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Attune Limit</span>
            <input
              type="number"
              min={0}
              max={10}
              value={draft.attunementLimit}
              onChange={(e) =>
                setDraft({ ...draft, attunementLimit: Math.max(0, Number(e.target.value) || 0) })
              }
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">AC Shield</span>
            <input
              type="number"
              value={draft.ac.shield}
              onChange={(e) =>
                setDraft({ ...draft, ac: { ...draft.ac, shield: Number(e.target.value) || 0 } })
              }
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block col-span-2 sm:col-span-1">
            <span className="text-xs text-[var(--muted)]">Heroic Insp Max</span>
            <select
              aria-label="Heroic Inspiration Max"
              value={getHeroicInspirationMax(draft)}
              onChange={(e) =>
                setDraft(setHeroicInspirationMax(draft, Number(e.target.value)))
              }
              className="codex-input w-full px-2.5 py-2 font-mono text-sm mt-1 tabular-nums"
            >
              <option value={1}>1 (RAW)</option>
              <option value={2}>2 (House Rule)</option>
              <option value={3}>3 (House Rule)</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Senses</span>
            <input
              type="text"
              value={draft.senses}
              onChange={(e) => setDraft({ ...draft, senses: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Languages</span>
            <input
              type="text"
              value={draft.languages}
              onChange={(e) => setDraft({ ...draft, languages: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Armor, Weapon &amp; Tool Proficiencies</span>
            <input
              type="text"
              value={draft.proficiencies}
              onChange={(e) => setDraft({ ...draft, proficiencies: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
        </div>
      </form>
    </Modal>
    <MissingFeaturesModal
      open={missingOpen}
      character={{
        ...draft,
        classes: draftClasses,
        className: draftClasses[0]?.name ?? draft.className,
        subclass: draftClasses[0]?.subclass ?? draft.subclass,
        level: totalLevel,
      }}
      compendium={compendium}
      onClose={() => setMissingOpen(false)}
      onApply={(updated, addedFeatures, addedResources) => {
        setDraft((prev) => ({
          ...prev,
          features: updated.features,
          resources: updated.resources,
        }));
        if (onNotify) {
          onNotify(
            addedResources > 0
              ? `Added ${addedFeatures} feature(s) and ${addedResources} tracker(s) to draft — click Save Changes.`
              : `Added ${addedFeatures} feature(s) to draft — click Save Changes.`
          );
        }
      }}
    />
    </>
  );
}
