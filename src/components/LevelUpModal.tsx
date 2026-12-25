import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpCircle, Dices, Plus } from 'lucide-react';
import type { Character, ClassEntry, SkillKey } from '../types/dnd';
import { CLASS_CATALOG_2024, lookupClassCatalog } from '../data/catalog2024';
import {
  applyLevelUpPlan,
  buildLevelUpPlan,
  featureKey,
  getSkillLabel,
  hasLevelIncrease,
} from '../engine/creation';
import { rollExpression } from '../engine/dice';
import {
  createClassEntry,
  getCharacterClasses,
} from '../engine/multiclass';
import {
  clampLevel,
  formatMod,
  getAbilityMod,
  SKILLS,
} from '../engine/rules';
import { Modal } from './Modal';

export function LevelUpModal({
  open,
  character,
  presetClasses,
  onClose,
  onApply,
}: {
  open: boolean;
  character: Character;
  presetClasses?: ClassEntry[];
  onClose: () => void;
  onApply: (updated: Character, summary: string) => void;
}) {
  const baseClasses = useMemo(() => getCharacterClasses(character), [character]);
  const [nextClasses, setNextClasses] = useState<ClassEntry[]>(baseClasses);
  const [newClassChoice, setNewClassChoice] = useState<string>('Rogue');

  const [hpMode, setHpMode] = useState<'average' | 'roll' | 'manual'>('average');
  const [rolledHpDetails, setRolledHpDetails] = useState<string | null>(null);
  const [manualHpGain, setManualHpGain] = useState<number>(0);

  const [selectedFeatureKeys, setSelectedFeatureKeys] = useState<Set<string>>(new Set());
  const [applyResources, setApplyResources] = useState(true);
  const [applyProficiencies, setApplyProficiencies] = useState(true);
  const [autoApplySpellSlots, setAutoApplySpellSlots] = useState(true);
  const [pickedSkills, setPickedSkills] = useState<Record<string, SkillKey>>({});
  const [subclassByClass, setSubclassByClass] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const initialNext =
      presetClasses && presetClasses.length > 0
        ? presetClasses.map((c) => ({ ...c }))
        : baseClasses.map((c, idx) =>
            idx === 0 ? { ...c, level: clampLevel(c.level + 1) } : { ...c }
          );
    setNextClasses(initialNext);

    const used = new Set(initialNext.map((c) => c.name.trim().toLowerCase()));
    const suggestion =
      CLASS_CATALOG_2024.find((c) => !used.has(c.name.toLowerCase()))?.name ?? 'Rogue';
    setNewClassChoice(suggestion);

    setHpMode('average');
    setRolledHpDetails(null);
    setApplyResources(true);
    setApplyProficiencies(true);
    setAutoApplySpellSlots(true);
    setPickedSkills({});
    setSubclassByClass({});
  }, [open, baseClasses, presetClasses]);

  const plan = useMemo(
    () => buildLevelUpPlan(character, nextClasses),
    [character, nextClasses]
  );

  // Pre-select all newly unlocked features whenever the plan changes
  useEffect(() => {
    if (!open) return;
    setSelectedFeatureKeys(
      new Set(plan.fixedFeaturesToAdd.map((f) => featureKey(f.source, f.name)))
    );
    if (hpMode === 'average') {
      setManualHpGain(plan.averageHpGain);
    }
  }, [open, plan, hpMode]);

  const canApply = hasLevelIncrease(baseClasses, nextClasses);
  const conMod = getAbilityMod(character.abilities.con);
  const effectiveHpGain =
    hpMode === 'average' ? plan.averageHpGain : Math.max(0, manualHpGain || 0);

  const usedClassNames = new Set(nextClasses.map((c) => c.name.trim().toLowerCase()));
  const availableNewClasses = CLASS_CATALOG_2024.filter(
    (c) => !usedClassNames.has(c.name.toLowerCase())
  );

  const incrementClassLevel = (id: string, delta: number) => {
    setNextClasses((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const base = baseClasses.find(
          (b) => b.name.trim().toLowerCase() === c.name.trim().toLowerCase()
        );
        const minLvl = base ? base.level : 1;
        return { ...c, level: Math.max(minLvl, Math.min(20, c.level + delta)) };
      })
    );
    setRolledHpDetails(null);
  };

  const handleAddNewClass = () => {
    if (!newClassChoice || usedClassNames.has(newClassChoice.toLowerCase())) return;
    const cat = lookupClassCatalog(newClassChoice);
    setNextClasses((prev) => [
      ...prev,
      createClassEntry(newClassChoice, 1, '', {
        hitDie: cat?.hitDie ?? 8,
        spellcastingAbility: cat?.spellcastingAbility,
      }),
    ]);
    setRolledHpDetails(null);
  };

  const handleRemoveAddedClass = (id: string) => {
    const target = nextClasses.find((c) => c.id === id);
    if (!target) return;
    const existed = baseClasses.some(
      (b) => b.name.trim().toLowerCase() === target.name.trim().toLowerCase()
    );
    if (existed) return;
    setNextClasses((prev) => prev.filter((c) => c.id !== id));
    setRolledHpDetails(null);
  };

  const handleRollHp = () => {
    let total = plan.bonusHpFromSpeciesOrFeat;
    const parts: string[] = [];
    for (const lvl of plan.levelsGainedHitDice) {
      const rolled = rollExpression(`1d${lvl.hitDie}`, {
        label: `${lvl.className} L${lvl.levelNumber} HP`,
      });
      const dieVal = rolled?.total ?? Math.floor(lvl.hitDie / 2) + 1;
      const gained = Math.max(1, dieVal + conMod);
      total += gained;
      parts.push(`d${lvl.hitDie}=${dieVal}${formatMod(conMod)}→${gained}`);
    }
    if (plan.bonusHpFromSpeciesOrFeat > 0) {
      parts.push(`+${plan.bonusHpFromSpeciesOrFeat} bonus`);
    }
    setHpMode('roll');
    setManualHpGain(total);
    setRolledHpDetails(parts.join(', '));
  };

  const toggleFeature = (key: string) => {
    setSelectedFeatureKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleConfirm = () => {
    if (!canApply) return;
    const skillList = Object.values(pickedSkills).filter(Boolean) as SkillKey[];
    const updated = applyLevelUpPlan(character, nextClasses, plan, {
      hpGain: effectiveHpGain,
      selectedFeatureKeys,
      applyResources,
      pickedSkills: skillList,
      subclassByClass,
      autoApplySpellSlots,
      applyProficiencies,
    });
    const summary = `Leveled up ${updated.name} to Level ${updated.level} (+${effectiveHpGain} HP, ${selectedFeatureKeys.size} feature(s) added).`;
    onApply(updated, summary);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Level Up · ${character.name}`}
      subtitle={`Level ${plan.previousTotalLevel} → ${plan.nextTotalLevel} · PB +${plan.previousPb} → +${plan.nextPb}`}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="codex-btn-ghost px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={!canApply}
            onClick={handleConfirm}
            className="codex-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <ArrowUpCircle className="w-4 h-4" />
            Apply Level Up
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Class Level Steppers & Add Multiclass */}
        <section className="codex-elevated p-4 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
            Choose Class Progression
          </h3>

          <div className="space-y-2">
            {nextClasses.map((cls) => {
              const base = baseClasses.find(
                (b) => b.name.trim().toLowerCase() === cls.name.trim().toLowerCase()
              );
              const isNew = !base;
              const minLvl = base ? base.level : 1;
              return (
                <div
                  key={cls.id}
                  className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border)] last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text)] truncate">
                      {cls.name}
                      {cls.subclass ? (
                        <span className="text-xs font-normal text-[var(--muted)]">
                          {' '}
                          ({cls.subclass})
                        </span>
                      ) : null}
                      {isNew && (
                        <span className="ml-2 text-[11px] font-mono text-[var(--primary)]">
                          NEW
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                      d{cls.hitDie} · {base ? `Lvl ${base.level} → ${cls.level}` : `New Lvl ${cls.level}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isNew && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAddedClass(cls.id)}
                        className="codex-btn-ghost px-2 py-1 text-xs text-[var(--muted)] hover:text-[var(--crimson)]"
                      >
                        Remove
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={cls.level <= minLvl}
                      aria-label={`Decrease ${cls.name} level`}
                      onClick={() => incrementClassLevel(cls.id, -1)}
                      className="codex-btn-ghost min-w-[34px] min-h-[34px] font-mono text-sm disabled:opacity-30"
                    >
                      -
                    </button>
                    <span className="font-mono text-sm font-semibold w-7 text-center tabular-nums">
                      {cls.level}
                    </span>
                    <button
                      type="button"
                      disabled={cls.level >= 20}
                      aria-label={`Increase ${cls.name} level`}
                      onClick={() => incrementClassLevel(cls.id, 1)}
                      className="codex-btn-ghost min-w-[34px] min-h-[34px] font-mono text-sm disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {availableNewClasses.length > 0 && (
            <div className="flex items-center gap-2 pt-2 border-t border-[var(--border)]">
              <select
                value={newClassChoice}
                onChange={(e) => setNewClassChoice(e.target.value)}
                aria-label="Multiclass to add"
                className="codex-input flex-1 px-2.5 py-2 text-sm"
              >
                {availableNewClasses.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} (d{c.hitDie})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddNewClass}
                className="codex-btn-ghost px-3 py-2 text-xs inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> Add Multiclass
              </button>
            </div>
          )}

          {plan.prerequisiteWarnings.length > 0 && (
            <div className="pt-2 border-t border-[var(--border)] space-y-1 text-xs text-[var(--amber)]">
              {plan.prerequisiteWarnings.map((w, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {canApply && (
          <>
            {/* HP Gain */}
            <section className="codex-elevated p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text)]">Hit Point Increase</h3>
                  <p className="text-xs text-[var(--muted)] font-mono tabular-nums">
                    CON {formatMod(conMod)} · {character.hp.max} → {character.hp.max + effectiveHpGain} HP
                    {plan.bonusHpFromSpeciesOrFeat > 0
                      ? ` (includes +${plan.bonusHpFromSpeciesOrFeat} Dwarf/Tough)`
                      : ''}
                  </p>
                </div>
                <span className="font-mono text-lg font-bold text-[var(--health)] tabular-nums">
                  +{effectiveHpGain}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setHpMode('average');
                    setManualHpGain(plan.averageHpGain);
                    setRolledHpDetails(null);
                  }}
                  className={`min-h-[34px] px-3 rounded-lg border ${
                    hpMode === 'average'
                      ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-medium'
                      : 'border-[var(--border)] text-[var(--muted)]'
                  }`}
                >
                  Take Average (+{plan.averageHpGain})
                </button>
                <button
                  type="button"
                  onClick={handleRollHp}
                  className={`min-h-[34px] px-3 rounded-lg border inline-flex items-center gap-1.5 ${
                    hpMode === 'roll'
                      ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-medium'
                      : 'border-[var(--border)] text-[var(--muted)]'
                  }`}
                >
                  <Dices className="w-3.5 h-3.5" /> Roll Hit Die
                </button>
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-[var(--muted)]">Custom:</span>
                  <input
                    type="number"
                    min={0}
                    aria-label="Custom HP gain"
                    value={effectiveHpGain}
                    onChange={(e) => {
                      setHpMode('manual');
                      setManualHpGain(Math.max(0, Number(e.target.value) || 0));
                      setRolledHpDetails(null);
                    }}
                    className="codex-input w-20 px-2 py-1.5 font-mono text-sm tabular-nums"
                  />
                </label>
              </div>
              {rolledHpDetails && (
                <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                  Rolled: {rolledHpDetails}
                </p>
              )}
            </section>

            {/* Choices: Subclass / Multiclass Skills / ASI reminders */}
            {plan.choicePrompts.length > 0 && (
              <section className="codex-elevated p-4 space-y-3">
                <h3 className="text-sm font-semibold text-[var(--text)]">Choices &amp; Milestones</h3>
                {plan.choicePrompts.map((prompt) => {
                  if (prompt.kind === 'subclass') {
                    return (
                      <div key={prompt.id} className="space-y-1.5 text-xs">
                        <div className="font-medium text-[var(--text)]">{prompt.title}</div>
                        <input
                          type="text"
                          value={subclassByClass[prompt.className] ?? ''}
                          onChange={(e) =>
                            setSubclassByClass((prev) => ({
                              ...prev,
                              [prompt.className]: e.target.value,
                            }))
                          }
                          placeholder={prompt.suggestedSubclasses?.[0] ?? 'Enter subclass'}
                          className="codex-input w-full px-3 py-1.5 text-sm"
                        />
                        {prompt.suggestedSubclasses && (
                          <div className="flex flex-wrap gap-1.5">
                            {prompt.suggestedSubclasses.map((sc) => (
                              <button
                                key={sc}
                                type="button"
                                onClick={() =>
                                  setSubclassByClass((prev) => ({
                                    ...prev,
                                    [prompt.className]: sc,
                                  }))
                                }
                                className={`px-2 py-0.5 rounded border text-[11px] ${
                                  subclassByClass[prompt.className] === sc
                                    ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary)]/10'
                                    : 'border-[var(--border)] text-[var(--muted)]'
                                }`}
                              >
                                {sc}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (prompt.kind === 'skill') {
                    const eligibleSkills =
                      prompt.skillChoices === 'any'
                        ? SKILLS
                        : SKILLS.filter(
                            (s) =>
                              Array.isArray(prompt.skillChoices) &&
                              prompt.skillChoices.includes(s.key)
                          );
                    return (
                      <div key={prompt.id} className="space-y-1.5 text-xs">
                        <div className="font-medium text-[var(--text)]">{prompt.title}</div>
                        <p className="text-[11px] text-[var(--muted)]">{prompt.description}</p>
                        <select
                          value={pickedSkills[prompt.id] ?? ''}
                          onChange={(e) =>
                            setPickedSkills((prev) => ({
                              ...prev,
                              [prompt.id]: e.target.value as SkillKey,
                            }))
                          }
                          className="codex-input w-full px-3 py-1.5 text-sm"
                        >
                          <option value="">Choose a skill...</option>
                          {eligibleSkills.map((sk) => {
                            const already = character.skills[sk.key] !== 'none';
                            return (
                              <option key={sk.key} value={sk.key}>
                                {getSkillLabel(sk.key)}
                                {already ? ' (already proficient)' : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={prompt.id}
                      className="text-xs pb-2 border-b border-[var(--border)] last:border-b-0 last:pb-0"
                    >
                      <div className="font-medium text-[var(--text)]">{prompt.title}</div>
                      <p className="text-[11px] text-[var(--muted)] mt-0.5">{prompt.description}</p>
                    </div>
                  );
                })}
              </section>
            )}

            {/* Newly Unlocked Features */}
            <section className="codex-elevated p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--text)]">
                  New Features ({selectedFeatureKeys.size} / {plan.fixedFeaturesToAdd.length})
                </h3>
              </div>

              {plan.fixedFeaturesToAdd.length === 0 ? (
                <p className="text-xs text-[var(--muted)]">
                  No new class features or species traits to add for this level change.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {plan.fixedFeaturesToAdd.map((f) => {
                    const key = featureKey(f.source, f.name);
                    return (
                      <label
                        key={key}
                        className="flex items-start gap-2.5 p-2 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={selectedFeatureKeys.has(key)}
                          onChange={() => toggleFeature(key)}
                          className="mt-0.5 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-[var(--text)]">
                            {f.name}{' '}
                            <span className="font-mono text-[11px] font-normal text-[var(--muted)]">
                              · {f.source} · {f.actionType}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--muted)] mt-0.5">{f.description}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {plan.skippedDuplicateFeatures.length > 0 && (
                <p className="text-[11px] text-[var(--muted)] pt-1">
                  Already on sheet (skipped): {plan.skippedDuplicateFeatures.join(', ')}
                </p>
              )}
            </section>

            {/* Resources, Proficiencies & Spell Slots */}
            <section className="codex-elevated p-4 space-y-2 text-xs">
              {plan.resourcesToSync.length > 0 && (
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyResources}
                    onChange={(e) => setApplyResources(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="text-[var(--text)]">Update resource trackers:</strong>{' '}
                    <span className="text-[var(--muted)] font-mono">
                      {plan.resourcesToSync
                        .map((r) =>
                          r.previousMax !== undefined
                            ? `${r.name} (${r.previousMax} → ${r.max})`
                            : `${r.name} (${r.max}/${r.recharge})`
                        )
                        .join(' · ')}
                    </span>
                  </span>
                </label>
              )}

              {plan.proficiencyGrants.length > 0 && (
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyProficiencies}
                    onChange={(e) => setApplyProficiencies(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="text-[var(--text)]">Add multiclass proficiencies:</strong>{' '}
                    <span className="text-[var(--muted)]">{plan.proficiencyGrants.join('; ')}</span>
                  </span>
                </label>
              )}

              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoApplySpellSlots}
                  onChange={(e) => setAutoApplySpellSlots(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong className="text-[var(--text)]">
                    Sync 2024 spell slots &amp; Pact Magic
                  </strong>{' '}
                  <span className="text-[var(--muted)] font-mono tabular-nums">
                    (Caster L{plan.prevCasterLevel} → L{plan.nextCasterLevel}
                    {plan.nextPact.max > 0
                      ? ` · Pact ${plan.prevPact.max}→${plan.nextPact.max}×L${plan.nextPact.level}`
                      : ''}
                    )
                  </span>
                </span>
              </label>
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}
