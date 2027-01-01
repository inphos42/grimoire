import { useState } from 'react';
import { Dices, Pencil, Plus, RotateCcw, Sparkles, Swords, Trash2 } from 'lucide-react';
import type {
  AbilityKey,
  AttackEntry,
  Character,
  CompendiumEntry,
  FeatureActionType,
  FeatureEntry,
  RechargeType,
  ResourceTracker,
  WeaponMastery,
} from '../types/dnd';
import {
  formatMod,
  getAttackDamageBonus,
  getAttackToHit,
  uid,
  WEAPON_MASTERIES,
} from '../engine/rules';
import { Modal } from './Modal';
import { MissingFeaturesModal } from './MissingFeaturesModal';

const MASTERY_LIST = Object.keys(WEAPON_MASTERIES) as WeaponMastery[];
const RECHARGE_TYPES: RechargeType[] = ['Short', 'Long', 'Daily', 'Manual'];
const ACTION_TYPES: FeatureActionType[] = ['Action', 'Bonus', 'Reaction', 'Passive', 'Special'];

function formatAttackDamageFormula(damageDice: string, bonus: number): string {
  const trimmed = damageDice.replace(/\s+/g, '');
  if (bonus === 0) return trimmed;
  const trailingFlat = trimmed.match(/^(.+?)([+-]\d+)$/);
  if (trailingFlat && !/[dD]$/.test(trailingFlat[1])) {
    const combined = Number(trailingFlat[2]) + bonus;
    return `${trailingFlat[1]}${combined !== 0 ? formatMod(combined) : ''}`;
  }
  return `${trimmed}${formatMod(bonus)}`;
}

export function CombatTab({
  character,
  compendium = [],
  onChange,
  onRollCheck,
  onRollFormula,
  onNotify,
}: {
  character: Character;
  compendium?: CompendiumEntry[];
  onChange: (updated: Character) => void;
  onRollCheck: (label: string, modifier: number) => void;
  onRollFormula: (formula: string, label: string) => void;
  onNotify?: (msg: string) => void;
}) {
  const [featureFilter, setFeatureFilter] = useState<FeatureActionType | 'All'>('All');
  const [expandedMastery, setExpandedMastery] = useState<string | null>(null);

  const [editingAttack, setEditingAttack] = useState<AttackEntry | null>(null);
  const [editingResource, setEditingResource] = useState<ResourceTracker | null>(null);
  const [editingFeature, setEditingFeature] = useState<FeatureEntry | null>(null);
  const [missingOpen, setMissingOpen] = useState(false);

  const saveAttack = (entry: AttackEntry) => {
    const exists = character.attacks.some((a) => a.id === entry.id);
    const next = exists
      ? character.attacks.map((a) => (a.id === entry.id ? entry : a))
      : [...character.attacks, entry];
    onChange({ ...character, attacks: next, updatedAt: new Date().toISOString() });
    setEditingAttack(null);
  };

  const deleteAttack = (id: string) => {
    onChange({
      ...character,
      attacks: character.attacks.filter((a) => a.id !== id),
      updatedAt: new Date().toISOString(),
    });
  };

  const saveResource = (entry: ResourceTracker) => {
    const max = Math.max(1, Math.floor(entry.max || 1));
    const normalized: ResourceTracker = {
      ...entry,
      max,
      current: Math.max(0, Math.min(max, Math.floor(entry.current || 0))),
    };
    const exists = character.resources.some((r) => r.id === normalized.id);
    const next = exists
      ? character.resources.map((r) => (r.id === normalized.id ? normalized : r))
      : [...character.resources, normalized];
    onChange({ ...character, resources: next, updatedAt: new Date().toISOString() });
    setEditingResource(null);
  };

  const adjustResource = (id: string, delta: number) => {
    onChange({
      ...character,
      resources: character.resources.map((r) =>
        r.id === id
          ? { ...r, current: Math.max(0, Math.min(r.max, r.current + delta)) }
          : r
      ),
      updatedAt: new Date().toISOString(),
    });
  };

  const deleteResource = (id: string) => {
    onChange({
      ...character,
      resources: character.resources.filter((r) => r.id !== id),
      updatedAt: new Date().toISOString(),
    });
  };

  const saveFeature = (entry: FeatureEntry) => {
    const exists = character.features.some((f) => f.id === entry.id);
    const next = exists
      ? character.features.map((f) => (f.id === entry.id ? entry : f))
      : [...character.features, entry];
    onChange({ ...character, features: next, updatedAt: new Date().toISOString() });
    setEditingFeature(null);
  };

  const deleteFeature = (id: string) => {
    onChange({
      ...character,
      features: character.features.filter((f) => f.id !== id),
      updatedAt: new Date().toISOString(),
    });
  };

  const filteredFeatures =
    featureFilter === 'All'
      ? character.features
      : character.features.filter((f) => f.actionType === featureFilter);

  return (
    <div className="space-y-6">
      {/* Weapon Attacks */}
      <section className="codex-card p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              Weapon Attacks &amp; Masteries
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Tap to-hit or damage formulas to roll directly into the dice tray.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditingAttack({
                id: uid('atk'),
                name: 'New Weapon',
                ability: 'str',
                proficient: true,
                magicBonus: 0,
                damageDice: '1d8',
                damageType: 'Slashing',
                range: '5 ft',
                properties: '',
                mastery: 'None',
              })
            }
            className="codex-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Add Attack
          </button>
        </div>

        {character.attacks.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--muted)]">
            No weapon attacks added yet. Add one above or attach a weapon from the Library compendium.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {character.attacks.map((atk) => {
              const toHit = getAttackToHit(character, atk);
              const dmgBonus = getAttackDamageBonus(character, atk);
              const dmgFormula = formatAttackDamageFormula(atk.damageDice, dmgBonus);
              const showMastery = expandedMastery === atk.id;

              return (
                <div key={atk.id} className="py-3.5 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Swords className="w-4 h-4 text-[var(--primary)] shrink-0" />
                        <span className="font-medium text-sm text-[var(--text)]">{atk.name}</span>
                        <span className="text-xs text-[var(--muted)]">
                          · {atk.range}
                          {atk.properties ? ` · ${atk.properties}` : ''}
                        </span>
                      </div>
                      {atk.mastery !== 'None' && (
                        <div className="mt-1 flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setExpandedMastery(showMastery ? null : atk.id)}
                            className="min-h-[32px] inline-flex items-center font-medium text-[var(--tertiary)] hover:underline"
                          >
                            Mastery: {atk.mastery} {showMastery ? '(hide)' : '(rules)'}
                          </button>
                        </div>
                      )}
                      {atk.notes && (
                        <p className="text-xs text-[var(--muted)] mt-1">{atk.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRollCheck(`${atk.name} Attack`, toHit)}
                        className="min-h-[40px] px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--elevated)] hover:border-[var(--primary)] font-mono text-sm font-semibold text-[var(--primary)] tabular-nums inline-flex items-center gap-1.5"
                      >
                        <Dices className="w-3.5 h-3.5" />
                        {formatMod(toHit)}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRollFormula(dmgFormula, `${atk.name} Damage (${atk.damageType})`)
                        }
                        className="min-h-[40px] px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--elevated)] hover:border-[var(--secondary)] font-mono text-sm font-semibold text-[var(--text)] tabular-nums"
                      >
                        {dmgFormula} {atk.damageType.slice(0, 4)}
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${atk.name}`}
                        onClick={() => setEditingAttack(atk)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${atk.name}`}
                        onClick={() => deleteAttack(atk.id)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--crimson)] hover:bg-[var(--hover)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {showMastery && atk.mastery !== 'None' && (
                    <div className="codex-elevated px-3.5 py-2.5 text-xs text-[var(--muted)]">
                      <strong className="text-[var(--text)]">{atk.mastery}:</strong>{' '}
                      {WEAPON_MASTERIES[atk.mastery]}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Resource Trackers */}
      <section className="codex-card p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              Limited-Use Resources
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Recharge automatically on Short or Long Rest based on each resource’s schedule.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditingResource({
                id: uid('res'),
                name: 'New Resource',
                current: 1,
                max: 1,
                recharge: 'Short',
              })
            }
            className="codex-btn-ghost px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Add Resource
          </button>
        </div>

        {character.resources.length === 0 ? (
          <p className="text-sm text-[var(--muted)] py-6 text-center">
            No tracked class resources yet (e.g., Action Surge, Rage, Ki, Channel Divinity).
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {character.resources.map((res) => (
              <div
                key={res.id}
                className="codex-elevated p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-[var(--text)] truncate">
                      {res.name}
                    </div>
                    <div className="text-xs text-[var(--muted)]">
                      Recharges: {res.recharge} Rest
                    </div>
                    {res.notes && (
                      <p className="text-xs text-[var(--muted)] mt-1">{res.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Reset ${res.name}`}
                      onClick={() => adjustResource(res.id, res.max)}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--primary)]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${res.name}`}
                      onClick={() => setEditingResource(res)}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--text)]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${res.name}`}
                      onClick={() => deleteResource(res.id)}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--crimson)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  {res.max <= 10 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {Array.from({ length: res.max }, (_, idx) => {
                        const available = idx < res.current;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              onChange({
                                ...character,
                                resources: character.resources.map((r) =>
                                  r.id === res.id
                                    ? { ...r, current: available ? idx : idx + 1 }
                                    : r
                                ),
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            aria-label={`${res.name} charge ${idx + 1}`}
                            className="min-w-[32px] min-h-[32px] rounded-md border transition-colors"
                            style={{
                              borderColor: 'var(--primary)',
                              backgroundColor: available ? 'var(--primary)' : 'transparent',
                            }}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <span className="font-mono text-sm text-[var(--muted)] tabular-nums">
                      Pool
                    </span>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={res.current <= 0}
                      onClick={() => adjustResource(res.id, -1)}
                      className="codex-btn-ghost w-8 h-8 font-mono disabled:opacity-35"
                    >
                      -
                    </button>
                    <span className="font-mono text-sm font-semibold tabular-nums min-w-[3rem] text-center">
                      {res.current}/{res.max}
                    </span>
                    <button
                      type="button"
                      disabled={res.current >= res.max}
                      onClick={() => adjustResource(res.id, 1)}
                      className="codex-btn-ghost w-8 h-8 font-mono disabled:opacity-35"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Features */}
      <section className="codex-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            Features &amp; Traits
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg p-1 bg-[var(--elevated)] border border-[var(--border)] overflow-x-auto">
              {(['All', ...ACTION_TYPES] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFeatureFilter(type)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    featureFilter === type
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMissingOpen(true)}
              className="codex-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap text-[var(--primary)] hover:border-[var(--primary)]"
            >
              <Sparkles className="w-3.5 h-3.5" /> Find Missing
            </button>
            <button
              type="button"
              onClick={() =>
                setEditingFeature({
                  id: uid('feat'),
                  name: '',
                  source: character.className,
                  actionType: 'Passive',
                  description: '',
                })
              }
              className="codex-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>

        {filteredFeatures.length === 0 ? (
          <p className="text-sm text-[var(--muted)] py-6 text-center">
            No features match this filter.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {filteredFeatures.map((feat) => (
              <div key={feat.id} className="py-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-medium text-sm text-[var(--text)]">{feat.name}</span>
                    <span className="text-xs text-[var(--muted)]">
                      · {feat.actionType} · {feat.source}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--muted)] mt-1 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Edit ${feat.name}`}
                    onClick={() => setEditingFeature(feat)}
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--text)]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${feat.name}`}
                    onClick={() => deleteFeature(feat.id)}
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--crimson)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Attack Editor Modal */}
      {editingAttack && (
        <Modal
          open
          onClose={() => setEditingAttack(null)}
          title="Weapon Attack"
          footer={
            <>
              <button type="button" onClick={() => setEditingAttack(null)} className="codex-btn-ghost px-4 py-2 text-sm">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => saveAttack(editingAttack)}
                className="codex-btn-primary px-4 py-2 text-sm"
              >
                Save Attack
              </button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Name</span>
              <input
                type="text"
                value={editingAttack.name}
                onChange={(e) => setEditingAttack({ ...editingAttack, name: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Ability</span>
              <select
                value={editingAttack.ability}
                onChange={(e) =>
                  setEditingAttack({ ...editingAttack, ability: e.target.value as AbilityKey | 'none' })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              >
                <option value="str">STR</option>
                <option value="dex">DEX</option>
                <option value="con">CON</option>
                <option value="int">INT</option>
                <option value="wis">WIS</option>
                <option value="cha">CHA</option>
                <option value="none">None</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Magic Bonus</span>
              <input
                type="number"
                value={editingAttack.magicBonus}
                onChange={(e) =>
                  setEditingAttack({ ...editingAttack, magicBonus: Number(e.target.value) || 0 })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Custom To-Hit (optional)</span>
              <input
                type="number"
                placeholder="Auto"
                value={editingAttack.customToHit ?? ''}
                onChange={(e) =>
                  setEditingAttack({
                    ...editingAttack,
                    customToHit: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Custom Damage Bonus (optional)</span>
              <input
                type="number"
                placeholder="Auto"
                value={editingAttack.damageBonus ?? ''}
                onChange={(e) =>
                  setEditingAttack({
                    ...editingAttack,
                    damageBonus: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Damage Dice</span>
              <input
                type="text"
                value={editingAttack.damageDice}
                onChange={(e) => setEditingAttack({ ...editingAttack, damageDice: e.target.value })}
                placeholder="1d8"
                className="codex-input w-full px-3 py-2 font-mono mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Damage Type</span>
              <input
                type="text"
                value={editingAttack.damageType}
                onChange={(e) => setEditingAttack({ ...editingAttack, damageType: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Range</span>
              <input
                type="text"
                value={editingAttack.range}
                onChange={(e) => setEditingAttack({ ...editingAttack, range: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">2024 Weapon Mastery</span>
              <select
                value={editingAttack.mastery}
                onChange={(e) =>
                  setEditingAttack({ ...editingAttack, mastery: e.target.value as WeaponMastery })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              >
                {MASTERY_LIST.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Properties</span>
              <input
                type="text"
                value={editingAttack.properties}
                onChange={(e) => setEditingAttack({ ...editingAttack, properties: e.target.value })}
                placeholder="Finesse, Light, Thrown"
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                checked={editingAttack.proficient}
                onChange={(e) =>
                  setEditingAttack({ ...editingAttack, proficient: e.target.checked })
                }
              />
              <span>Proficient with this weapon</span>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Notes</span>
              <textarea
                rows={2}
                value={editingAttack.notes ?? ''}
                onChange={(e) => setEditingAttack({ ...editingAttack, notes: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
          </div>
        </Modal>
      )}

      {/* Resource Editor Modal */}
      {editingResource && (
        <Modal
          open
          onClose={() => setEditingResource(null)}
          title="Resource Tracker"
          footer={
            <>
              <button type="button" onClick={() => setEditingResource(null)} className="codex-btn-ghost px-4 py-2 text-sm">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => saveResource(editingResource)}
                className="codex-btn-primary px-4 py-2 text-sm"
              >
                Save Resource
              </button>
            </>
          }
        >
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label className="block col-span-2">
              <span className="text-xs text-[var(--muted)]">Name</span>
              <input
                type="text"
                value={editingResource.name}
                onChange={(e) => setEditingResource({ ...editingResource, name: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Current</span>
              <input
                type="number"
                min={0}
                max={editingResource.max}
                value={editingResource.current}
                onChange={(e) =>
                  setEditingResource({
                    ...editingResource,
                    current: Math.max(
                      0,
                      Math.min(editingResource.max, Number(e.target.value) || 0)
                    ),
                  })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Maximum</span>
              <input
                type="number"
                min={1}
                value={editingResource.max}
                onChange={(e) => {
                  const nextMax = Math.max(1, Number(e.target.value) || 1);
                  setEditingResource({
                    ...editingResource,
                    max: nextMax,
                    current: Math.min(editingResource.current, nextMax),
                  });
                }}
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block col-span-2">
              <span className="text-xs text-[var(--muted)]">Recharge</span>
              <select
                value={editingResource.recharge}
                onChange={(e) =>
                  setEditingResource({ ...editingResource, recharge: e.target.value as RechargeType })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              >
                {RECHARGE_TYPES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block col-span-2">
              <span className="text-xs text-[var(--muted)]">Notes</span>
              <textarea
                rows={2}
                value={editingResource.notes ?? ''}
                onChange={(e) => setEditingResource({ ...editingResource, notes: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
          </div>
        </Modal>
      )}

      {/* Feature Editor Modal */}
      {editingFeature && (
        <Modal
          open
          onClose={() => setEditingFeature(null)}
          title="Feature / Trait"
          footer={
            <>
              <button type="button" onClick={() => setEditingFeature(null)} className="codex-btn-ghost px-4 py-2 text-sm">
                Cancel
              </button>
              <button
                type="button"
                disabled={!editingFeature.name.trim()}
                onClick={() => saveFeature(editingFeature)}
                className="codex-btn-primary px-4 py-2 text-sm disabled:opacity-40"
              >
                Save Feature
              </button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Name</span>
              <input
                type="text"
                value={editingFeature.name}
                onChange={(e) => setEditingFeature({ ...editingFeature, name: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Source</span>
              <input
                type="text"
                value={editingFeature.source}
                onChange={(e) => setEditingFeature({ ...editingFeature, source: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Action Type</span>
              <select
                value={editingFeature.actionType}
                onChange={(e) =>
                  setEditingFeature({
                    ...editingFeature,
                    actionType: e.target.value as FeatureActionType,
                  })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              >
                {ACTION_TYPES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Description</span>
              <textarea
                rows={4}
                value={editingFeature.description}
                onChange={(e) =>
                  setEditingFeature({ ...editingFeature, description: e.target.value })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
          </div>
        </Modal>
      )}

      <MissingFeaturesModal
        open={missingOpen}
        character={character}
        compendium={compendium}
        onClose={() => setMissingOpen(false)}
        onApply={(updated, addedFeatures, addedResources) => {
          onChange(updated);
          if (onNotify) {
            onNotify(
              addedResources > 0
                ? `Added ${addedFeatures} feature(s) and ${addedResources} tracker(s).`
                : `Added ${addedFeatures} feature(s).`
            );
          }
        }}
      />
    </div>
  );
}
