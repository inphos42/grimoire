import { useState } from 'react';
import { Dices, Focus, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { AbilityKey, Character, SpellEntry, SpellSchool } from '../types/dnd';
import {
  formatMod,
  getAbilityMod,
  getProficiencyBonus,
  getSpellAttackBonus,
  getSpellSaveDC,
  SPELL_SCHOOLS,
  uid,
} from '../engine/rules';
import {
  computeMulticlassPactMagic,
  computeMulticlassSpellSlots,
  getCharacterClasses,
  getEffectiveCasterLevel,
  getSpellAttackBonusForSpell,
  getSpellcastingAbilityForSpell,
  getSpellSaveDCForSpell,
} from '../engine/multiclass';
import { Modal } from './Modal';

export function SpellsTab({
  character,
  onChange,
  onRollCheck,
  onRollFormula,
}: {
  character: Character;
  onChange: (updated: Character) => void;
  onRollCheck: (label: string, modifier: number) => void;
  onRollFormula: (formula: string, label: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [onlyPrepared, setOnlyPrepared] = useState(false);
  const [editingSlots, setEditingSlots] = useState(false);
  const [editingSpell, setEditingSpell] = useState<SpellEntry | null>(null);

  const spellDC = getSpellSaveDC(character);
  const spellAtk = getSpellAttackBonus(character);
  const characterClasses = getCharacterClasses(character);
  const effectiveCasterLevel = getEffectiveCasterLevel(characterClasses);

  const activeConcentrationSpell = character.spellcasting.spells.find(
    (s) => s.id === character.spellcasting.concentratingSpellId
  );

  const updateSpellcasting = (patch: Partial<Character['spellcasting']>) => {
    onChange({
      ...character,
      spellcasting: { ...character.spellcasting, ...patch },
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleSlot = (level: number, pipIndex: number) => {
    const slot = character.spellcasting.slots[level] ?? { current: 0, max: 0 };
    const available = pipIndex < slot.current;
    const nextCurrent = available ? pipIndex : pipIndex + 1;
    updateSpellcasting({
      slots: {
        ...character.spellcasting.slots,
        [level]: { ...slot, current: nextCurrent },
      },
    });
  };

  const togglePactSlot = (pipIndex: number) => {
    const pact = character.spellcasting.pactMagic;
    const available = pipIndex < pact.current;
    updateSpellcasting({
      pactMagic: { ...pact, current: available ? pipIndex : pipIndex + 1 },
    });
  };

  const saveSpell = (entry: SpellEntry) => {
    const exists = character.spellcasting.spells.some((s) => s.id === entry.id);
    const next = exists
      ? character.spellcasting.spells.map((s) => (s.id === entry.id ? entry : s))
      : [...character.spellcasting.spells, entry];
    updateSpellcasting({ spells: next });
    setEditingSpell(null);
  };

  const deleteSpell = (id: string) => {
    updateSpellcasting({
      spells: character.spellcasting.spells.filter((s) => s.id !== id),
      concentratingSpellId:
        character.spellcasting.concentratingSpellId === id
          ? null
          : character.spellcasting.concentratingSpellId,
    });
  };

  const filtered = character.spellcasting.spells.filter((sp) => {
    if (onlyPrepared && !sp.prepared && sp.level > 0) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      sp.name.toLowerCase().includes(q) ||
      sp.school.toLowerCase().includes(q) ||
      sp.description.toLowerCase().includes(q)
    );
  });

  const groupedLevels = Array.from({ length: 10 }, (_, lvl) => ({
    level: lvl,
    spells: filtered.filter((s) => s.level === lvl),
  })).filter((g) => g.spells.length > 0);

  const visibleSlotLevels = Array.from({ length: 9 }, (_, i) => i + 1).filter(
    (lvl) => (character.spellcasting.slots[lvl]?.max ?? 0) > 0
  );

  return (
    <div className="space-y-5">
      {/* Spellcasting Summary & Concentration */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="codex-card p-5 lg:col-span-7 grid grid-cols-3 gap-3 items-center">
          <div>
            <label
              htmlFor="spellcasting-ability"
              className="text-xs text-[var(--muted)] block mb-1"
            >
              Casting Ability
            </label>
            <select
              id="spellcasting-ability"
              value={character.spellcasting.ability}
              onChange={(e) =>
                updateSpellcasting({ ability: e.target.value as AbilityKey })
              }
              className="codex-input w-full px-3 py-2 font-mono text-sm uppercase"
            >
              <option value="int">INT</option>
              <option value="wis">WIS</option>
              <option value="cha">CHA</option>
            </select>
          </div>

          <div className="text-center border-l border-[var(--border)] pl-3">
            <div className="text-xs text-[var(--muted)]">Save DC</div>
            <div className="font-mono text-3xl font-bold text-[var(--text)] tabular-nums mt-0.5">
              {spellDC}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onRollCheck('Spell Attack', spellAtk)}
            className="text-center border-l border-[var(--border)] pl-3 hover:opacity-80 transition-opacity"
          >
            <div className="text-xs text-[var(--muted)]">Spell Attack</div>
            <div className="font-mono text-3xl font-bold text-[var(--tertiary)] tabular-nums mt-0.5">
              {formatMod(spellAtk)}
            </div>
          </button>
        </div>

        <div className="codex-card p-5 lg:col-span-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
              <Focus className="w-3.5 h-3.5 text-[var(--tertiary)]" />
              <span>Concentration</span>
            </div>
            {activeConcentrationSpell ? (
              <div className="mt-1">
                <div className="font-medium text-sm text-[var(--text)] truncate">
                  {activeConcentrationSpell.name}
                </div>
                <div className="text-xs text-[var(--muted)]">
                  {activeConcentrationSpell.duration}
                </div>
              </div>
            ) : (
              <div className="text-sm text-[var(--muted)] mt-1">Not concentrating</div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeConcentrationSpell && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onRollCheck(
                      'Concentration Save (CON)',
                      getAbilityMod(character.abilities.con) +
                        (character.saves.con ? getProficiencyBonus(character.level) : 0)
                    )
                  }
                  className="codex-btn-ghost px-2.5 py-1.5 text-xs"
                >
                  Save
                </button>
                <button
                  type="button"
                  aria-label="Drop concentration"
                  onClick={() => updateSpellcasting({ concentratingSpellId: null })}
                  className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--crimson)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Spell Slots & Pact Magic */}
      <section className="codex-card p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Spell Slots &amp; Pact Magic
          </h2>
          <button
            type="button"
            onClick={() => setEditingSlots(true)}
            className="codex-btn-ghost px-3 py-1.5 text-xs whitespace-nowrap"
          >
            Configure Slots
          </button>
        </div>

        {visibleSlotLevels.length === 0 && character.spellcasting.pactMagic.max === 0 ? (
          <p className="text-xs text-[var(--muted)]">
            No spell slots configured. Click &ldquo;Configure Slots&rdquo; to set levels 1–9 or Pact Magic.
          </p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {character.spellcasting.pactMagic.max > 0 && (
              <div className="codex-elevated px-4 py-3 flex items-center gap-4">
                <div>
                  <div className="text-xs font-medium text-[var(--primary)]">
                    Pact Magic (Lvl {character.spellcasting.pactMagic.level})
                  </div>
                  <div className="text-[11px] text-[var(--muted)]">Short Rest</div>
                </div>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: character.spellcasting.pactMagic.max }, (_, idx) => {
                    const avail = idx < character.spellcasting.pactMagic.current;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => togglePactSlot(idx)}
                        aria-label={`Pact Magic slot ${idx + 1}`}
                        className="w-6 h-6 rounded-full border transition-colors"
                        style={{
                          borderColor: 'var(--primary)',
                          backgroundColor: avail ? 'var(--primary)' : 'transparent',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {visibleSlotLevels.map((lvl) => {
              const slot = character.spellcasting.slots[lvl];
              return (
                <div key={lvl} className="codex-elevated px-3.5 py-2.5 flex items-center gap-3">
                  <span className="font-mono text-xs font-semibold text-[var(--text)] tabular-nums">
                    L{lvl}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: slot.max }, (_, idx) => {
                      const avail = idx < slot.current;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleSlot(lvl, idx)}
                          aria-label={`Level ${lvl} slot ${idx + 1}`}
                          className="w-5 h-5 rounded-md border transition-colors"
                          style={{
                            borderColor: 'var(--tertiary)',
                            backgroundColor: avail ? 'var(--tertiary)' : 'transparent',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Spellbook List */}
      <section className="codex-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search spells..."
              className="codex-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOnlyPrepared(!onlyPrepared)}
              className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                onlyPrepared
                  ? 'border-[var(--tertiary)] text-[var(--tertiary)] bg-[var(--tertiary)]/10'
                  : 'border-[var(--border-strong)] text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              Prepared Only
            </button>
            <button
              type="button"
              onClick={() =>
                setEditingSpell({
                  id: uid('sp'),
                  name: '',
                  level: 1,
                  school: 'Evocation',
                  castingTime: 'Action',
                  range: '60 ft',
                  components: 'V, S',
                  duration: 'Instantaneous',
                  concentration: false,
                  ritual: false,
                  prepared: true,
                  description: '',
                })
              }
              className="codex-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Spell
            </button>
          </div>
        </div>

        {groupedLevels.length === 0 ? (
          <p className="text-sm text-[var(--muted)] py-10 text-center">
            No spells found. Add a spell above or attach one from the Library compendium.
          </p>
        ) : (
          <div className="space-y-5">
            {groupedLevels.map((group) => (
              <div key={group.level}>
                <h3 className="font-display text-sm font-semibold text-[var(--primary)] pb-2 border-b border-[var(--border)]">
                  {group.level === 0 ? 'Cantrips' : `Level ${group.level}`}
                </h3>
                <div className="divide-y divide-[var(--border)]">
                  {group.spells.map((sp) => {
                    const isConc = character.spellcasting.concentratingSpellId === sp.id;
                    const spAbility = getSpellcastingAbilityForSpell(character, sp);
                    const spMod = getAbilityMod(character.abilities[spAbility]);
                    const spDC = getSpellSaveDCForSpell(character, sp);
                    const spAtk = getSpellAttackBonusForSpell(character, sp);
                    const hasClassOverride = Boolean(
                      sp.sourceClass && spAbility !== character.spellcasting.ability
                    );
                    return (
                      <div key={sp.id} className="py-3.5 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              {sp.level > 0 && (
                                <button
                                  type="button"
                                  aria-label={`Toggle prepared for ${sp.name}`}
                                  onClick={() =>
                                    updateSpellcasting({
                                      spells: character.spellcasting.spells.map((s) =>
                                        s.id === sp.id ? { ...s, prepared: !s.prepared } : s
                                      ),
                                    })
                                  }
                                  className="w-4 h-4 rounded-full border shrink-0 transition-colors"
                                  style={{
                                    borderColor: sp.prepared
                                      ? 'var(--tertiary)'
                                      : 'var(--border-strong)',
                                    backgroundColor: sp.prepared
                                      ? 'var(--tertiary)'
                                      : 'transparent',
                                  }}
                                />
                              )}
                              <span className="font-medium text-sm text-[var(--text)]">
                                {sp.name}
                              </span>
                              <span className="text-xs text-[var(--muted)]">
                                {sp.school} · {sp.castingTime} · {sp.range} · {sp.duration}
                                {sp.sourceClass ? ` · ${sp.sourceClass}` : ''}
                                {hasClassOverride ? ` (${spAbility.toUpperCase()})` : ''}
                                {sp.ritual ? ' · Ritual' : ''}
                                {sp.concentration ? ' · Conc' : ''}
                              </span>
                            </div>
                            <p className="text-sm text-[var(--muted)] mt-1 leading-relaxed">
                              {sp.description}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {sp.concentration && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateSpellcasting({
                                    concentratingSpellId: isConc ? null : sp.id,
                                  })
                                }
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                  isConc
                                    ? 'border-[var(--tertiary)] bg-[var(--tertiary)]/15 text-[var(--tertiary)]'
                                    : 'border-[var(--border-strong)] text-[var(--muted)] hover:text-[var(--text)]'
                                }`}
                              >
                                {isConc ? 'Focusing' : 'Concentrate'}
                              </button>
                            )}
                            {sp.attackRoll && (
                              <button
                                type="button"
                                onClick={() => onRollCheck(`${sp.name} Attack`, spAtk)}
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--elevated)] hover:border-[var(--tertiary)] font-mono text-xs font-semibold text-[var(--tertiary)] tabular-nums inline-flex items-center gap-1"
                              >
                                <Dices className="w-3 h-3" /> {formatMod(spAtk)}
                              </button>
                            )}
                            {sp.saveAbility && (
                              <span className="px-2 py-1.5 font-mono text-xs text-[var(--muted)] tabular-nums">
                                DC {spDC} {sp.saveAbility.toUpperCase()}
                              </span>
                            )}
                            {sp.damageFormula && (
                              <button
                                type="button"
                                onClick={() =>
                                  onRollFormula(
                                    sp.damageFormula!,
                                    `${sp.name} (${sp.damageType || 'Damage'})`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--elevated)] hover:border-[var(--primary)] font-mono text-xs font-semibold text-[var(--text)] tabular-nums"
                              >
                                {sp.damageFormula}
                              </button>
                            )}
                            {sp.healingFormula && (
                              <button
                                type="button"
                                onClick={() =>
                                  onRollFormula(
                                    `${sp.healingFormula}${formatMod(spMod)}`,
                                    `${sp.name} Healing`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--health)]/50 text-[var(--health)] font-mono text-xs font-semibold tabular-nums"
                              >
                                {sp.healingFormula}{formatMod(spMod)}
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Edit ${sp.name}`}
                              onClick={() => setEditingSpell(sp)}
                              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--text)]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${sp.name}`}
                              onClick={() => deleteSpell(sp.id)}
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
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Configure Spell Slots Modal */}
      <Modal
        open={editingSlots}
        onClose={() => setEditingSlots(false)}
        title="Configure Spell Slots"
        subtitle="Levels 1–9 and Warlock Pact Magic"
        footer={
          <button
            type="button"
            onClick={() => setEditingSlots(false)}
            className="codex-btn-primary px-4 py-2 text-sm"
          >
            Done
          </button>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="codex-elevated p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[var(--muted)]">
              <div className="font-medium text-[var(--text)]">
                2024 Multiclass Caster Level: <span className="font-mono tabular-nums">{effectiveCasterLevel}</span>
              </div>
              <div className="mt-0.5">
                Full ×1 · Half ÷2 (rounded up) · Third ÷3 · Warlock Pact Magic separate.
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                updateSpellcasting({
                  slots: computeMulticlassSpellSlots(
                    characterClasses,
                    character.spellcasting.slots
                  ),
                  pactMagic: computeMulticlassPactMagic(
                    characterClasses,
                    character.spellcasting.pactMagic
                  ),
                })
              }
              className="codex-btn-ghost px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
            >
              Auto-calculate (2024)
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => {
              const slot = character.spellcasting.slots[lvl] ?? { current: 0, max: 0 };
              return (
                <label key={lvl} className="block">
                  <span className="text-xs text-[var(--muted)]">Level {lvl} max</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={slot.max}
                    onChange={(e) => {
                      const max = Math.max(0, Math.min(10, Number(e.target.value) || 0));
                      const delta = max - slot.max;
                      updateSpellcasting({
                        slots: {
                          ...character.spellcasting.slots,
                          [lvl]: {
                            max,
                            current: Math.max(0, Math.min(max, slot.current + (delta > 0 ? delta : 0))),
                          },
                        },
                      });
                    }}
                    className="codex-input w-full px-3 py-1.5 font-mono mt-1 tabular-nums"
                  />
                </label>
              );
            })}
          </div>
          <div className="pt-3 border-t border-[var(--border)] grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Pact Magic Slot Level</span>
              <select
                value={character.spellcasting.pactMagic.level}
                onChange={(e) =>
                  updateSpellcasting({
                    pactMagic: {
                      ...character.spellcasting.pactMagic,
                      level: Number(e.target.value),
                    },
                  })
                }
                className="codex-input w-full px-3 py-1.5 font-mono mt-1"
              >
                {[1, 2, 3, 4, 5].map((l) => (
                  <option key={l} value={l}>
                    Level {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Pact Magic Max Slots</span>
              <input
                type="number"
                min={0}
                max={6}
                value={character.spellcasting.pactMagic.max}
                onChange={(e) => {
                  const max = Math.max(0, Math.min(6, Number(e.target.value) || 0));
                  updateSpellcasting({
                    pactMagic: {
                      ...character.spellcasting.pactMagic,
                      max,
                      current: max,
                    },
                  });
                }}
                className="codex-input w-full px-3 py-1.5 font-mono mt-1 tabular-nums"
              />
            </label>
          </div>
        </div>
      </Modal>

      {/* Spell Editor Modal */}
      {editingSpell && (
        <Modal
          open
          onClose={() => setEditingSpell(null)}
          title="Spell Details"
          maxWidth="max-w-xl"
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingSpell(null)}
                className="codex-btn-ghost px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!editingSpell.name.trim()}
                onClick={() => saveSpell(editingSpell)}
                className="codex-btn-primary px-4 py-2 text-sm disabled:opacity-40"
              >
                Save Spell
              </button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Spell Name</span>
              <input
                type="text"
                value={editingSpell.name}
                onChange={(e) => setEditingSpell({ ...editingSpell, name: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Level (0 = Cantrip)</span>
              <input
                type="number"
                min={0}
                max={9}
                value={editingSpell.level}
                onChange={(e) =>
                  setEditingSpell({
                    ...editingSpell,
                    level: Math.max(0, Math.min(9, Number(e.target.value) || 0)),
                  })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">School</span>
              <select
                value={editingSpell.school}
                onChange={(e) =>
                  setEditingSpell({ ...editingSpell, school: e.target.value as SpellSchool })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              >
                {SPELL_SCHOOLS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Source Class (for multiclass casting ability)</span>
              <select
                value={editingSpell.sourceClass ?? ''}
                onChange={(e) =>
                  setEditingSpell({
                    ...editingSpell,
                    sourceClass: e.target.value || undefined,
                  })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              >
                <option value="">Default ({character.spellcasting.ability.toUpperCase()})</option>
                {characterClasses.map((cls) => (
                  <option key={cls.id} value={cls.name}>
                    {cls.name}
                    {cls.spellcastingAbility
                      ? ` (${cls.spellcastingAbility.toUpperCase()})`
                      : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Casting Time</span>
              <input
                type="text"
                value={editingSpell.castingTime}
                onChange={(e) => setEditingSpell({ ...editingSpell, castingTime: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Range</span>
              <input
                type="text"
                value={editingSpell.range}
                onChange={(e) => setEditingSpell({ ...editingSpell, range: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Components</span>
              <input
                type="text"
                value={editingSpell.components}
                onChange={(e) => setEditingSpell({ ...editingSpell, components: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Duration</span>
              <input
                type="text"
                value={editingSpell.duration}
                onChange={(e) => setEditingSpell({ ...editingSpell, duration: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Damage Formula</span>
              <input
                type="text"
                value={editingSpell.damageFormula ?? ''}
                onChange={(e) =>
                  setEditingSpell({ ...editingSpell, damageFormula: e.target.value || undefined })
                }
                placeholder="e.g. 8d6"
                className="codex-input w-full px-3 py-2 font-mono mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Damage Type</span>
              <input
                type="text"
                value={editingSpell.damageType ?? ''}
                onChange={(e) =>
                  setEditingSpell({ ...editingSpell, damageType: e.target.value || undefined })
                }
                placeholder="e.g. Fire"
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Healing Formula</span>
              <input
                type="text"
                value={editingSpell.healingFormula ?? ''}
                onChange={(e) =>
                  setEditingSpell({ ...editingSpell, healingFormula: e.target.value || undefined })
                }
                placeholder="e.g. 2d4"
                className="codex-input w-full px-3 py-2 font-mono mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Saving Throw</span>
              <select
                value={editingSpell.saveAbility ?? ''}
                onChange={(e) =>
                  setEditingSpell({
                    ...editingSpell,
                    saveAbility: e.target.value as AbilityKey | '',
                  })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              >
                <option value="">None</option>
                <option value="str">STR</option>
                <option value="dex">DEX</option>
                <option value="con">CON</option>
                <option value="int">INT</option>
                <option value="wis">WIS</option>
                <option value="cha">CHA</option>
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2 pt-1">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(editingSpell.attackRoll)}
                  onChange={(e) =>
                    setEditingSpell({ ...editingSpell, attackRoll: e.target.checked })
                  }
                />
                <span>Attack Roll</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingSpell.concentration}
                  onChange={(e) =>
                    setEditingSpell({ ...editingSpell, concentration: e.target.checked })
                  }
                />
                <span>Concentration</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingSpell.ritual}
                  onChange={(e) => setEditingSpell({ ...editingSpell, ritual: e.target.checked })}
                />
                <span>Ritual</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingSpell.prepared}
                  onChange={(e) => setEditingSpell({ ...editingSpell, prepared: e.target.checked })}
                />
                <span>Prepared</span>
              </label>
            </div>
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Description</span>
              <textarea
                rows={4}
                value={editingSpell.description}
                onChange={(e) =>
                  setEditingSpell({ ...editingSpell, description: e.target.value })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
          </div>
        </Modal>
      )}
    </div>
  );
}
