import { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Dices,
  Eye,
  EyeOff,
  Heart,
  PawPrint,
  Pencil,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  AbilityKey,
  Character,
  Companion,
  CompanionAction,
  CompanionActionKind,
  CompanionKind,
  CompanionScalingMode,
  CompendiumEntry,
  Condition2024,
  SkillKey,
  SkillLevel,
} from '../types/dnd';
import {
  COMPANION_KINDS,
  COMPANION_PRESETS_2024,
  createCompanionFromPreset,
  type CompanionPreset,
} from '../data/companions';
import {
  applyCompanionDamage,
  applyCompanionHealing,
  companionToCompendiumEntry,
  getCompanionSaveBonus,
  getCompanionSkillBonus,
  isCompendiumCreatureEntry,
  resolveCompanionDataFromEntry,
  resolveCompanionStats,
} from '../engine/companions';
import {
  ABILITIES,
  CONDITIONS_2024,
  formatMod,
  getAbilityMod,
  SKILLS,
  uid,
} from '../engine/rules';
import { Modal } from './Modal';

const CREATURE_PAGE_SIZE = 60;
const SIZES: Companion['size'][] = ['Tiny', 'Small', 'Medium', 'Large', 'Huge'];
const ACTION_KINDS: CompanionActionKind[] = ['Attack', 'Action', 'Bonus', 'Reaction'];
const SCALING_OPTIONS: { value: CompanionScalingMode; label: string }[] = [
  { value: 'none', label: 'None (fixed stats)' },
  { value: 'beast-land', label: 'Beast of the Land (2024 Ranger)' },
  { value: 'beast-sky', label: 'Beast of the Sky (2024 Ranger)' },
  { value: 'beast-sea', label: 'Beast of the Sea (2024 Ranger)' },
];

function createEmptyCompanion(): Companion {
  return {
    id: uid('cmp'),
    name: 'New Companion',
    kind: 'Pet',
    creatureType: 'Small Beast',
    size: 'Small',
    ac: 12,
    hp: { current: 10, max: 10, temp: 0 },
    speed: '30 ft',
    initiativeBonus: 1,
    proficiencyBonus: 2,
    abilities: { str: 10, dex: 12, con: 10, int: 6, wis: 12, cha: 8 },
    saves: { str: false, dex: false, con: false, int: false, wis: false, cha: false },
    skills: {},
    senses: 'Passive Perception 11',
    languages: '—',
    conditions: [],
    actions: [
      {
        id: uid('act'),
        name: 'Strike',
        kind: 'Attack',
        toHit: 3,
        damageDice: '1d4',
        damageBonus: 1,
        damageType: 'Bludgeoning',
        range: '5 ft',
        description: '',
      },
    ],
    traits: '',
    notes: '',
    active: true,
    autoHealOnLongRest: true,
    scalingMode: 'none',
  };
}

function formatDamageFormula(dice: string | undefined, bonus: number | null | undefined): string {
  const clean = (dice ?? '').replace(/\s+/g, '');
  if (!clean) return bonus ? String(bonus) : '';
  const b = bonus ?? 0;
  if (b === 0) return clean;
  // Flat damage like "1"
  if (/^\d+$/.test(clean)) return String(Number(clean) + b);
  return `${clean}${formatMod(b)}`;
}

function cycleSkillLevel(cur: SkillLevel | undefined): SkillLevel {
  if (!cur || cur === 'none') return 'proficient';
  if (cur === 'proficient') return 'expertise';
  return 'none';
}

export function CompanionsTab({
  character,
  compendium = [],
  onChange,
  onSaveToCompendium,
  onRollCheck,
  onRollFormula,
  onNotify,
}: {
  character: Character;
  compendium?: CompendiumEntry[];
  onChange: (updated: Character) => void;
  onSaveToCompendium?: (entry: CompendiumEntry) => void;
  onRollCheck: (label: string, modifier: number) => void;
  onRollFormula: (formula: string, label?: string) => void;
  onNotify: (msg: string) => void;
}) {
  const companions = character.companions ?? [];
  const [filter, setFilter] = useState<'all' | 'active' | 'dismissed'>('all');
  const [presetOpen, setPresetOpen] = useState(false);
  const [pickerSource, setPickerSource] = useState<'all' | 'presets' | 'compendium'>('all');
  const [presetSearch, setPresetSearch] = useState('');
  const [visibleCreatureCount, setVisibleCreatureCount] = useState(CREATURE_PAGE_SIZE);
  const [editing, setEditing] = useState<Companion | null>(null);
  const [hpInputs, setHpInputs] = useState<Record<string, string>>({});
  const [openConditionsId, setOpenConditionsId] = useState<string | null>(null);

  const activeCount = companions.filter((c) => c.active).length;

  const filtered = useMemo(() => {
    if (filter === 'active') return companions.filter((c) => c.active);
    if (filter === 'dismissed') return companions.filter((c) => !c.active);
    return companions;
  }, [companions, filter]);

  const compendiumCreatures = useMemo(
    () => compendium.filter(isCompendiumCreatureEntry),
    [compendium]
  );

  const filteredPresets = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    return q
      ? COMPANION_PRESETS_2024.filter(
          (p) =>
            p.label.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.summary.toLowerCase().includes(q)
        )
      : COMPANION_PRESETS_2024;
  }, [presetSearch]);

  const filteredCompendiumCreatures = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    return q
      ? compendiumCreatures.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.subtitle.toLowerCase().includes(q) ||
            e.source.toLowerCase().includes(q) ||
            e.summary.toLowerCase().includes(q)
        )
      : compendiumCreatures;
  }, [compendiumCreatures, presetSearch]);

  const updateCompanionList = (nextList: Companion[]) => {
    onChange({
      ...character,
      companions: nextList,
      updatedAt: new Date().toISOString(),
    });
  };

  const upsertCompanion = (comp: Companion) => {
    const exists = companions.some((c) => c.id === comp.id);
    const nextList = exists
      ? companions.map((c) => (c.id === comp.id ? comp : c))
      : [...companions, comp];
    updateCompanionList(nextList);
  };

  const handleAddPreset = (preset: CompanionPreset) => {
    const created = createCompanionFromPreset(preset);
    const resolved = resolveCompanionStats(character, created);
    created.hp.max = resolved.maxHp;
    created.hp.current = resolved.maxHp;
    updateCompanionList([...companions, created]);
    setPresetOpen(false);
    setPresetSearch('');
    onNotify(`Added ${created.name} to Companions.`);
  };

  const handleAddCompendiumCreature = (entry: CompendiumEntry) => {
    const data = resolveCompanionDataFromEntry(entry);
    if (!data) return;
    const created: Companion = {
      ...data,
      id: uid('cmp'),
      actions: data.actions.map((a) => ({ ...a, id: uid('act') })),
    };
    updateCompanionList([...companions, created]);
    setPresetOpen(false);
    setPresetSearch('');
    onNotify(`Added ${created.name} from Compendium.`);
  };

  const handleSaveToCompendium = (comp: Companion) => {
    if (!onSaveToCompendium) return;
    onSaveToCompendium(companionToCompendiumEntry(comp, uid('custom-mon')));
  };

  const handleDelete = (comp: Companion) => {
    updateCompanionList(companions.filter((c) => c.id !== comp.id));
    onNotify(`Removed ${comp.name}.`);
  };

  const toggleCondition = (comp: Companion, cond: Condition2024) => {
    const exists = comp.conditions.includes(cond);
    const nextConds = exists
      ? comp.conditions.filter((c) => c !== cond)
      : [...comp.conditions, cond];
    upsertCompanion({ ...comp, conditions: nextConds });
  };

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <section className="codex-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[var(--text)] flex items-center gap-2">
              <PawPrint className="w-5 h-5 text-[var(--primary)]" />
              Companions
            </h1>
            <p className="text-xs text-[var(--muted)] mt-0.5 font-mono tabular-nums">
              {activeCount} active · {companions.length} total · Auto-saved with {character.name}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPickerSource('all');
                setPresetSearch('');
                setVisibleCreatureCount(CREATURE_PAGE_SIZE);
                setPresetOpen(true);
              }}
              className="codex-btn-ghost px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Add Preset / Creature
            </button>
            <button
              type="button"
              onClick={() => setEditing(createEmptyCompanion())}
              className="codex-btn-primary px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Custom Companion
            </button>
          </div>
        </div>

        {companions.length > 0 && (
          <div className="flex items-center gap-1.5 mt-4 pt-3 border-t border-[var(--border)]">
            {(['all', 'active', 'dismissed'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  filter === f
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Empty State */}
      {companions.length === 0 ? (
        <section className="codex-card p-6 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              No companions yet
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Add a familiar, loyal pet, mount, auto-scaling Ranger Primal Companion, or sidekick
              with its own full mini-sheet.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {COMPANION_PRESETS_2024.filter((p) =>
              ['preset-owl', 'preset-beast-land', 'preset-mastiff', 'preset-sidekick-warrior'].includes(p.id)
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleAddPreset(preset)}
                className="codex-btn-ghost px-3 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--primary)]" />
                {preset.label}
              </button>
            ))}
          </div>
        </section>
      ) : filtered.length === 0 ? (
        <p className="text-xs text-[var(--muted)] text-center py-8">
          No {filter} companions.
        </p>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((comp) => {
            const resolved = resolveCompanionStats(character, comp);
            const hpPct =
              resolved.maxHp > 0
                ? Math.max(0, Math.min(100, (comp.hp.current / resolved.maxHp) * 100))
                : 0;
            const hpColor =
              hpPct <= 25 ? 'var(--crimson)' : hpPct <= 55 ? 'var(--amber)' : 'var(--health)';
            const hpAmt = Math.max(0, parseInt(hpInputs[comp.id] ?? '5', 10) || 0);
            const trainedSkills = SKILLS.filter(
              (s) => comp.skills[s.key] === 'proficient' || comp.skills[s.key] === 'expertise'
            );
            const conditionsOpen = openConditionsId === comp.id;

            return (
              <article
                key={comp.id}
                className={`codex-card p-5 space-y-4 ${comp.active ? '' : 'opacity-70'}`}
              >
                {/* Companion Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="font-display text-xl font-semibold text-[var(--text)] truncate">
                        {comp.name}
                      </h2>
                      {!comp.active && (
                        <span className="font-mono text-[11px] text-[var(--muted)] shrink-0">
                          · Dismissed
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--muted)] mt-0.5">
                      {comp.kind} · {comp.size} {comp.creatureType} · {comp.speed}
                    </p>
                    {resolved.scalingNote && (
                      <p className="font-mono text-[11px] text-[var(--primary)] mt-0.5">
                        {resolved.scalingNote}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {onSaveToCompendium && (
                      <button
                        type="button"
                        onClick={() => handleSaveToCompendium(comp)}
                        aria-label={`Save ${comp.name} to Compendium`}
                        title="Save to Compendium"
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--primary)] hover:bg-[var(--hover)]"
                      >
                        <BookmarkPlus className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => upsertCompanion({ ...comp, active: !comp.active })}
                      aria-label={comp.active ? `Dismiss ${comp.name}` : `Activate ${comp.name}`}
                      title={comp.active ? 'Dismiss' : 'Set Active'}
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]"
                    >
                      {comp.active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(structuredClone(comp))}
                      aria-label={`Edit ${comp.name}`}
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--primary)] hover:bg-[var(--hover)]"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(comp)}
                      aria-label={`Delete ${comp.name}`}
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--crimson)] hover:bg-[var(--hover)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Vitals Strip */}
                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-12 sm:col-span-6 codex-elevated p-3 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] text-[var(--muted)] inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5" style={{ color: hpColor }} /> HP
                      </span>
                      <span className="font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                        {comp.hp.current} / {resolved.maxHp}
                        {comp.hp.temp > 0 ? (
                          <span className="text-[var(--tertiary)]"> +{comp.hp.temp}</span>
                        ) : null}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                      <div
                        className="h-full transition-all duration-200"
                        style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        aria-label={`${comp.name} HP adjustment`}
                        value={hpInputs[comp.id] ?? '5'}
                        onChange={(e) =>
                          setHpInputs((prev) => ({ ...prev, [comp.id]: e.target.value }))
                        }
                        className="codex-input w-14 px-2 py-1 font-mono text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => upsertCompanion(applyCompanionDamage(comp, hpAmt))}
                        className="codex-btn-ghost flex-1 px-2 py-1 text-[11px] font-medium text-[var(--crimson)]"
                      >
                        Dmg
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          upsertCompanion(applyCompanionHealing(comp, hpAmt, resolved.maxHp))
                        }
                        className="codex-btn-ghost flex-1 px-2 py-1 text-[11px] font-medium text-[var(--health)]"
                      >
                        Heal
                      </button>
                    </div>
                  </div>

                  <div className="col-span-4 sm:col-span-2 codex-elevated p-2.5 flex flex-col items-center justify-center text-center">
                    <Shield className="w-3.5 h-3.5 text-[var(--muted)] mb-0.5" />
                    <span className="font-mono text-lg font-bold tabular-nums text-[var(--text)]">
                      {resolved.ac}
                    </span>
                    <span className="text-[10px] text-[var(--muted)]">AC</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRollCheck(`${comp.name} Initiative`, comp.initiativeBonus)}
                    className="col-span-4 sm:col-span-2 codex-elevated p-2.5 flex flex-col items-center justify-center text-center hover:border-[var(--primary)] transition-colors"
                  >
                    <Zap className="w-3.5 h-3.5 text-[var(--primary)] mb-0.5" />
                    <span className="font-mono text-lg font-bold tabular-nums text-[var(--text)]">
                      {formatMod(comp.initiativeBonus)}
                    </span>
                    <span className="text-[10px] text-[var(--muted)]">Init</span>
                  </button>

                  <div className="col-span-4 sm:col-span-2 codex-elevated p-2.5 flex flex-col items-center justify-center text-center">
                    <span className="font-mono text-lg font-bold tabular-nums text-[var(--primary)]">
                      +{resolved.proficiencyBonus}
                    </span>
                    <span className="text-[10px] text-[var(--muted)]">PB</span>
                  </div>
                </div>

                {/* 6 Ability Scores & Saves */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {ABILITIES.map(({ key, short }) => {
                    const score = comp.abilities[key];
                    const mod = getAbilityMod(score);
                    const saveBonus = getCompanionSaveBonus(comp, key, resolved.proficiencyBonus);
                    const hasSave = comp.saves[key];
                    return (
                      <div key={key} className="codex-elevated p-2 text-center space-y-1">
                        <button
                          type="button"
                          onClick={() => onRollCheck(`${comp.name} ${short}`, mod)}
                          className="w-full hover:text-[var(--primary)] transition-colors"
                        >
                          <div className="font-mono text-[10px] text-[var(--muted)]">{short}</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                            {formatMod(mod)}
                          </div>
                          <div className="font-mono text-[10px] text-[var(--muted)] tabular-nums">
                            {score}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRollCheck(`${comp.name} ${short} Save`, saveBonus)}
                          className={`w-full pt-1 border-t border-[var(--border)] font-mono text-[10px] tabular-nums transition-colors ${
                            hasSave
                              ? 'text-[var(--primary)] font-semibold'
                              : 'text-[var(--muted)] hover:text-[var(--text)]'
                          }`}
                        >
                          Save {formatMod(saveBonus)}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Trained Skills */}
                {trainedSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {trainedSkills.map((sk) => {
                      const bonus = getCompanionSkillBonus(comp, sk.key, resolved.proficiencyBonus);
                      const isExp = comp.skills[sk.key] === 'expertise';
                      return (
                        <button
                          key={sk.key}
                          type="button"
                          onClick={() => onRollCheck(`${comp.name} ${sk.label}`, bonus)}
                          className="codex-btn-ghost px-2.5 py-1 text-[11px] font-mono tabular-nums inline-flex items-center gap-1"
                        >
                          <span>{sk.label}</span>
                          <span className={isExp ? 'text-[var(--primary)] font-semibold' : 'text-[var(--muted)]'}>
                            {formatMod(bonus)}
                            {isExp ? '★' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Actions & Attacks */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                    Actions &amp; Attacks
                  </h3>
                  {resolved.actions.length === 0 ? (
                    <p className="text-xs text-[var(--muted)]">No actions added yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {resolved.actions.map((act) => {
                        const dmgFormula = formatDamageFormula(act.damageDice, act.damageBonus);
                        return (
                          <div key={act.id} className="codex-elevated p-3 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-medium text-sm text-[var(--text)]">
                                  {act.name}
                                </span>{' '}
                                <span className="font-mono text-[11px] text-[var(--muted)]">
                                  · {act.kind}
                                  {act.range ? ` · ${act.range}` : ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {act.toHit !== undefined && act.toHit !== null && (
                                  <button
                                    type="button"
                                    aria-label={`Roll ${comp.name} ${act.name} hit`}
                                    onClick={() =>
                                      onRollCheck(`${comp.name} ${act.name} Hit`, act.toHit!)
                                    }
                                    className="codex-btn-ghost px-2 py-1 font-mono text-[11px] tabular-nums inline-flex items-center gap-1"
                                  >
                                    <Dices className="w-3 h-3 text-[var(--primary)]" />
                                    {formatMod(act.toHit)}
                                  </button>
                                )}
                                {dmgFormula && (
                                  <button
                                    type="button"
                                    aria-label={`Roll ${comp.name} ${act.name} damage`}
                                    onClick={() =>
                                      onRollFormula(
                                        dmgFormula,
                                        `${comp.name} ${act.name} (${act.damageType || 'Dmg'})`
                                      )
                                    }
                                    className="codex-btn-ghost px-2 py-1 font-mono text-[11px] tabular-nums text-[var(--amber)]"
                                  >
                                    {dmgFormula}
                                    {act.damageType ? ` ${act.damageType}` : ''}
                                  </button>
                                )}
                              </div>
                            </div>
                            {act.description && (
                              <p className="text-xs text-[var(--muted)]">{act.description}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Conditions & Senses / Traits */}
                <div className="space-y-2 pt-2 border-t border-[var(--border)] text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[var(--muted)]">
                      {comp.senses} · {comp.languages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenConditionsId(conditionsOpen ? null : comp.id)}
                      className="text-[var(--primary)] hover:underline text-xs font-medium"
                    >
                      {comp.conditions.length > 0
                        ? `Conditions (${comp.conditions.length})`
                        : 'Conditions'}
                    </button>
                  </div>

                  {comp.conditions.length > 0 && !conditionsOpen && (
                    <p className="text-[11px] text-[var(--amber)] font-mono">
                      Active: {comp.conditions.join(' · ')}
                    </p>
                  )}

                  {conditionsOpen && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                      {CONDITIONS_2024.map((c) => {
                        const on = comp.conditions.includes(c.name);
                        return (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() => toggleCondition(comp, c.name)}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] text-left transition-colors ${
                              on
                                ? 'border-[var(--amber)] bg-[var(--amber)]/15 text-[var(--amber)] font-medium'
                                : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'
                            }`}
                          >
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {comp.traits && (
                    <p className="text-xs text-[var(--muted)]">
                      <strong className="text-[var(--text)]">Traits:</strong> {comp.traits}
                    </p>
                  )}
                  {comp.notes && (
                    <p className="text-xs text-[var(--muted)]">
                      <strong className="text-[var(--text)]">Notes:</strong> {comp.notes}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Preset & Compendium Creature Picker Modal */}
      <Modal
        open={presetOpen}
        onClose={() => setPresetOpen(false)}
        title="Add Companion or Creature"
        subtitle="Built-in 2024 presets and all creatures from your Library Compendium"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={presetSearch}
                onChange={(e) => {
                  setPresetSearch(e.target.value);
                  setVisibleCreatureCount(CREATURE_PAGE_SIZE);
                }}
                placeholder="Search owl, beast, owlbear, dragon, CR..."
                className="codex-input w-full pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <div className="inline-flex rounded-lg p-0.5 bg-[var(--elevated)] border border-[var(--border)] shrink-0">
              {(
                [
                  { id: 'all', label: `All (${filteredPresets.length + filteredCompendiumCreatures.length})` },
                  { id: 'presets', label: `Presets (${filteredPresets.length})` },
                  { id: 'compendium', label: `Compendium (${filteredCompendiumCreatures.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPickerSource(tab.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    pickerSource === tab.id
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
            {(pickerSource === 'all' || pickerSource === 'presets') && filteredPresets.length > 0 && (
              <div className="space-y-2">
                {pickerSource === 'all' && (
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    Built-in Presets
                  </h3>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredPresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleAddPreset(preset)}
                      className="text-left p-3 rounded-xl border border-[var(--border)] bg-[var(--elevated)]/40 hover:border-[var(--primary)] transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm text-[var(--text)]">{preset.label}</span>
                        <span className="font-mono text-[10px] text-[var(--muted)] shrink-0">
                          {preset.category}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[var(--muted)]">
                        AC {preset.data.ac} · HP {preset.data.hp.max} · {preset.data.speed}
                      </p>
                      <p className="text-xs text-[var(--muted)] line-clamp-2">{preset.summary}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(pickerSource === 'all' || pickerSource === 'compendium') &&
              filteredCompendiumCreatures.length > 0 && (
                <div className="space-y-2">
                  {pickerSource === 'all' && (
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                      Compendium Creatures
                    </h3>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredCompendiumCreatures.slice(0, visibleCreatureCount).map((entry) => {
                      const resolved = resolveCompanionDataFromEntry(entry);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => handleAddCompendiumCreature(entry)}
                          className="text-left p-3 rounded-xl border border-[var(--border)] bg-[var(--elevated)]/40 hover:border-[var(--primary)] transition-colors space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-sm text-[var(--text)] truncate">
                              {entry.name}
                            </span>
                            <span className="font-mono text-[10px] text-[var(--primary)] shrink-0">
                              {entry.source}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-[var(--muted)]">
                            {resolved
                              ? `AC ${resolved.ac} · HP ${resolved.hp.max} · ${resolved.speed}`
                              : entry.subtitle}
                          </p>
                          <p className="text-xs text-[var(--muted)] line-clamp-2">{entry.summary}</p>
                        </button>
                      );
                    })}
                  </div>
                  {filteredCompendiumCreatures.length > visibleCreatureCount && (
                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => setVisibleCreatureCount((c) => c + CREATURE_PAGE_SIZE)}
                        className="codex-btn-ghost px-4 py-1.5 text-xs font-medium text-[var(--primary)]"
                      >
                        Show more ({filteredCompendiumCreatures.length - visibleCreatureCount}{' '}
                        remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}

            {(pickerSource === 'presets' && filteredPresets.length === 0) ||
            (pickerSource === 'compendium' && filteredCompendiumCreatures.length === 0) ||
            (pickerSource === 'all' &&
              filteredPresets.length === 0 &&
              filteredCompendiumCreatures.length === 0) ? (
              <p className="text-xs text-[var(--muted)] text-center py-6">
                No matching presets or compendium creatures.
              </p>
            ) : null}
          </div>
        </div>
      </Modal>

      {/* Companion Editor Modal */}
      {editing && (
        <CompanionEditorModal
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={(saved) => {
            upsertCompanion(saved);
            setEditing(null);
            onNotify(`Saved ${saved.name}.`);
          }}
        />
      )}
    </div>
  );
}

function CompanionEditorModal({
  initial,
  onClose,
  onSave,
}: {
  initial: Companion;
  onClose: () => void;
  onSave: (saved: Companion) => void;
}) {
  const [draft, setDraft] = useState<Companion>(initial);

  const updateAction = (id: string, patch: Partial<CompanionAction>) => {
    setDraft((prev) => ({
      ...prev,
      actions: prev.actions.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const addAction = () => {
    setDraft((prev) => ({
      ...prev,
      actions: [
        ...prev.actions,
        {
          id: uid('act'),
          name: 'New Action',
          kind: 'Attack',
          toHit: 3,
          damageDice: '1d6',
          damageBonus: 1,
          damageType: 'Slashing',
          range: '5 ft',
          description: '',
        },
      ],
    }));
  };

  const removeAction = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      actions: prev.actions.filter((a) => a.id !== id),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const maxHp = Math.max(1, Math.floor(draft.hp.max || 1));
    onSave({
      ...draft,
      name: draft.name.trim(),
      hp: {
        current: Math.min(maxHp, Math.max(0, Math.floor(draft.hp.current))),
        max: maxHp,
        temp: Math.max(0, Math.floor(draft.hp.temp || 0)),
      },
    });
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={`Edit Companion · ${draft.name || 'Unnamed'}`}
      subtitle="Full mini-sheet stats, abilities, saves, skills, and actions"
      maxWidth="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="codex-btn-ghost px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="submit"
            form="companion-editor-form"
            className="codex-btn-primary px-4 py-2 text-sm"
          >
            Save Companion
          </button>
        </>
      }
    >
      <form id="companion-editor-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Name</span>
            <input
              required
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Role / Kind</span>
            <select
              value={draft.kind}
              onChange={(e) => setDraft({ ...draft, kind: e.target.value as CompanionKind })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            >
              {COMPANION_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Size</span>
            <select
              value={draft.size}
              onChange={(e) => setDraft({ ...draft, size: e.target.value as Companion['size'] })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            >
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Creature Type</span>
            <input
              type="text"
              value={draft.creatureType}
              onChange={(e) => setDraft({ ...draft, creatureType: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">AC</span>
            <input
              type="number"
              min={0}
              value={draft.ac}
              onChange={(e) => setDraft({ ...draft, ac: Number(e.target.value) || 0 })}
              className="codex-input w-full px-2.5 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Max HP</span>
            <input
              type="number"
              min={1}
              value={draft.hp.max}
              onChange={(e) => {
                const max = Math.max(1, Number(e.target.value) || 1);
                setDraft({
                  ...draft,
                  hp: { ...draft.hp, max, current: Math.min(draft.hp.current, max) },
                });
              }}
              className="codex-input w-full px-2.5 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">PB</span>
            <input
              type="number"
              min={1}
              max={9}
              value={draft.proficiencyBonus}
              onChange={(e) =>
                setDraft({ ...draft, proficiencyBonus: Math.max(1, Number(e.target.value) || 2) })
              }
              className="codex-input w-full px-2.5 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Init Bonus</span>
            <input
              type="number"
              value={draft.initiativeBonus}
              onChange={(e) => setDraft({ ...draft, initiativeBonus: Number(e.target.value) || 0 })}
              className="codex-input w-full px-2.5 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Speed</span>
            <input
              type="text"
              value={draft.speed}
              onChange={(e) => setDraft({ ...draft, speed: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Auto-Scaling</span>
            <select
              value={draft.scalingMode ?? 'none'}
              onChange={(e) =>
                setDraft({ ...draft, scalingMode: e.target.value as CompanionScalingMode })
              }
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            >
              {SCALING_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text)]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
            />
            Active in party
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.autoHealOnLongRest}
              onChange={(e) => setDraft({ ...draft, autoHealOnLongRest: e.target.checked })}
            />
            Restore full HP on Long Rest
          </label>
        </div>

        {/* 6 Ability Scores & Save Proficiencies */}
        <section className="codex-elevated p-3 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
            Ability Scores &amp; Save Proficiencies
          </h3>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {ABILITIES.map(({ key, short }) => (
              <div key={key} className="space-y-1 text-center">
                <span className="font-mono text-[11px] text-[var(--muted)] block">{short}</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={draft.abilities[key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      abilities: {
                        ...draft.abilities,
                        [key]: Math.max(1, Math.min(30, Number(e.target.value) || 10)),
                      },
                    })
                  }
                  className="codex-input w-full px-1 py-1.5 text-center font-mono text-sm tabular-nums"
                />
                <label className="inline-flex items-center gap-1 text-[10px] text-[var(--muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.saves[key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        saves: { ...draft.saves, [key]: e.target.checked },
                      })
                    }
                  />
                  Save
                </label>
              </div>
            ))}
          </div>
        </section>

        {/* Skills (click to cycle none -> prof -> exp) */}
        <section className="codex-elevated p-3 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
            Skill Proficiencies (click to cycle)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
            {SKILLS.map((sk) => {
              const lvl = draft.skills[sk.key] ?? 'none';
              return (
                <button
                  key={sk.key}
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      skills: { ...draft.skills, [sk.key]: cycleSkillLevel(lvl) },
                    })
                  }
                  className={`px-2 py-1 rounded-lg border text-[11px] flex items-center justify-between gap-1 ${
                    lvl === 'expertise'
                      ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-medium'
                      : lvl === 'proficient'
                        ? 'border-[var(--primary)]/50 text-[var(--text)]'
                        : 'border-[var(--border)] text-[var(--muted)]'
                  }`}
                >
                  <span className="truncate">{sk.label}</span>
                  <span className="font-mono text-[10px]">
                    {lvl === 'expertise' ? 'Exp' : lvl === 'proficient' ? 'Prof' : '—'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Actions Editor */}
        <section className="codex-elevated p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
              Actions &amp; Attacks
            </h3>
            <button
              type="button"
              onClick={addAction}
              className="codex-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Action
            </button>
          </div>
          {draft.actions.map((act) => (
            <div
              key={act.id}
              className="space-y-2 pb-2.5 border-b border-[var(--border)] last:border-b-0 last:pb-0"
            >
              <div className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  value={act.name}
                  onChange={(e) => updateAction(act.id, { name: e.target.value })}
                  placeholder="Action name"
                  className="codex-input col-span-6 sm:col-span-5 px-2.5 py-1.5 text-xs"
                />
                <select
                  value={act.kind}
                  onChange={(e) =>
                    updateAction(act.id, { kind: e.target.value as CompanionActionKind })
                  }
                  className="codex-input col-span-4 sm:col-span-3 px-2 py-1.5 text-xs"
                >
                  {ACTION_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={act.range ?? ''}
                  onChange={(e) => updateAction(act.id, { range: e.target.value })}
                  placeholder="Range"
                  className="codex-input col-span-10 sm:col-span-3 px-2 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeAction(act.id)}
                  aria-label={`Remove ${act.name}`}
                  className="col-span-2 sm:col-span-1 flex items-center justify-center text-[var(--muted)] hover:text-[var(--crimson)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input
                  type="number"
                  value={act.toHit ?? ''}
                  onChange={(e) =>
                    updateAction(act.id, {
                      toHit: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  placeholder="To Hit (+)"
                  className="codex-input px-2 py-1 font-mono text-xs tabular-nums"
                />
                <input
                  type="text"
                  value={act.damageDice ?? ''}
                  onChange={(e) => updateAction(act.id, { damageDice: e.target.value })}
                  placeholder="Dice (1d6)"
                  className="codex-input px-2 py-1 font-mono text-xs"
                />
                <input
                  type="number"
                  value={act.damageBonus ?? ''}
                  onChange={(e) =>
                    updateAction(act.id, {
                      damageBonus: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  placeholder="Dmg +"
                  className="codex-input px-2 py-1 font-mono text-xs tabular-nums"
                />
                <input
                  type="text"
                  value={act.damageType ?? ''}
                  onChange={(e) => updateAction(act.id, { damageType: e.target.value })}
                  placeholder="Type"
                  className="codex-input px-2 py-1 text-xs"
                />
              </div>
              <input
                type="text"
                value={act.description}
                onChange={(e) => updateAction(act.id, { description: e.target.value })}
                placeholder="Effect / notes"
                className="codex-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>
          ))}
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Senses</span>
            <input
              type="text"
              value={draft.senses}
              onChange={(e) => setDraft({ ...draft, senses: e.target.value })}
              className="codex-input w-full px-3 py-1.5 text-xs mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Languages</span>
            <input
              type="text"
              value={draft.languages}
              onChange={(e) => setDraft({ ...draft, languages: e.target.value })}
              className="codex-input w-full px-3 py-1.5 text-xs mt-1"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs text-[var(--muted)]">Traits</span>
          <textarea
            rows={2}
            value={draft.traits}
            onChange={(e) => setDraft({ ...draft, traits: e.target.value })}
            className="codex-input w-full px-3 py-1.5 text-xs mt-1"
          />
        </label>
        <label className="block">
          <span className="text-xs text-[var(--muted)]">Notes</span>
          <textarea
            rows={2}
            value={draft.notes}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            className="codex-input w-full px-3 py-1.5 text-xs mt-1"
          />
        </label>
      </form>
    </Modal>
  );
}
