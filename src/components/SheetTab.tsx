import { useState } from 'react';
import {
  ArrowUpCircle,
  Dices,
  Heart,
  Moon,
  Pencil,
  Shield,
  Skull,
  Sparkles,
  Sun,
  Wind,
  Zap,
} from 'lucide-react';
import type { AbilityKey, Character, Condition2024, SkillKey, SkillLevel } from '../types/dnd';
import {
  ABILITIES,
  applyDamage,
  applyHealing,
  CONDITIONS_2024,
  formatMod,
  getAbilityMod,
  getArmorClass,
  getEffectiveSpeed,
  getExhaustionD20Penalty,
  getHeroicInspirationCount,
  getHeroicInspirationMax,
  getInitiativeBonus,
  getPassiveScore,
  getProficiencyBonus,
  getSaveBonus,
  getSkillBonus,
  setHeroicInspirationCount,
  SKILLS,
} from '../engine/rules';
import {
  formatClassesSummary,
  formatHitDiceSummary,
  getCharacterClasses,
  getCharacterHitDicePools,
} from '../engine/multiclass';
import { CharacterAvatar } from './GrimoireCrest';
import { Modal } from './Modal';

export function SheetTab({
  character,
  onChange,
  onRollCheck,
  onEditProfile,
  onLevelUp,
  onOpenRest,
}: {
  character: Character;
  onChange: (updated: Character) => void;
  onRollCheck: (label: string, modifier: number) => void;
  onEditProfile: () => void;
  onLevelUp: () => void;
  onOpenRest: (type: 'short' | 'long') => void;
}) {
  const [hpAmount, setHpAmount] = useState('5');
  const [acEditorOpen, setAcEditorOpen] = useState(false);
  const [activeConditionHelp, setActiveConditionHelp] = useState<Condition2024 | null>(null);

  const pb = getProficiencyBonus(character.level);
  const ac = getArmorClass(character);
  const speedInfo = getEffectiveSpeed(character);
  const initBonus = getInitiativeBonus(character);
  const exhPenalty = getExhaustionD20Penalty(character.exhaustion);

  const hpPct =
    character.hp.max > 0 ? Math.max(0, Math.min(100, (character.hp.current / character.hp.max) * 100)) : 0;
  const hpBarColor =
    hpPct <= 25 ? 'var(--crimson)' : hpPct <= 55 ? 'var(--amber)' : 'var(--health)';

  const parsedAmount = Math.max(0, parseInt(hpAmount, 10) || 0);

  const toggleCondition = (cond: Condition2024) => {
    const exists = character.conditions.includes(cond);
    const next = exists
      ? character.conditions.filter((c) => c !== cond)
      : [...character.conditions, cond];
    onChange({ ...character, conditions: next, updatedAt: new Date().toISOString() });
    if (!exists) setActiveConditionHelp(cond);
  };

  const cycleSkill = (skillKey: SkillKey) => {
    const current: SkillLevel = character.skills[skillKey] ?? 'none';
    const next: SkillLevel =
      current === 'none' ? 'proficient' : current === 'proficient' ? 'expertise' : 'none';
    onChange({
      ...character,
      skills: { ...character.skills, [skillKey]: next },
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleSave = (ability: AbilityKey) => {
    onChange({
      ...character,
      saves: { ...character.saves, [ability]: !character.saves[ability] },
      updatedAt: new Date().toISOString(),
    });
  };

  const updateAbilityScore = (ability: AbilityKey, value: number) => {
    const clamped = Math.max(1, Math.min(30, value || 1));
    onChange({
      ...character,
      abilities: { ...character.abilities, [ability]: clamped },
      updatedAt: new Date().toISOString(),
    });
  };

  const setDeathSave = (kind: 'successes' | 'failures', count: number) => {
    const current = character.deathSaves[kind];
    const next = current === count ? count - 1 : count;
    onChange({
      ...character,
      deathSaves: { ...character.deathSaves, [kind]: Math.max(0, Math.min(3, next)) },
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-5">
      {/* Character Header */}
      <section className="codex-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <CharacterAvatar
              name={character.name}
              portraitUrl={character.portraitUrl}
              sizeClass="w-16 h-16 sm:w-20 sm:h-20"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text)] truncate">
                  {character.name}
                </h1>
              </div>
              <p className="text-sm text-[var(--muted)] mt-0.5 truncate">
                {character.species} · {formatClassesSummary(getCharacterClasses(character))} · Level {character.level}
              </p>
              <p className="text-xs text-[var(--muted)] mt-0.5 truncate">
                {character.background} · {character.alignment} · Proficiency{' '}
                <span className="font-mono text-[var(--primary)] font-semibold tabular-nums">
                  +{pb}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenRest('short')}
              className="codex-btn-ghost px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sun className="w-3.5 h-3.5" />
              Short Rest
            </button>
            <button
              type="button"
              onClick={() => onOpenRest('long')}
              className="codex-btn-ghost px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Moon className="w-3.5 h-3.5" />
              Long Rest
            </button>
            <button
              type="button"
              onClick={onLevelUp}
              className="codex-btn-ghost px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              Level Up
            </button>
            <button
              type="button"
              onClick={onEditProfile}
              className="codex-btn-primary px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Profile
            </button>
          </div>
        </div>
      </section>

      {/* Vitals Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Hit Points Panel */}
        <div className="codex-card p-5 lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                <Heart className="w-3.5 h-3.5" style={{ color: hpBarColor }} />
                <span>Hit Points</span>
              </div>
              <div className="flex items-baseline gap-2 mt-1 font-mono tabular-nums">
                <span className="text-3xl font-bold text-[var(--text)]">
                  {character.hp.current}
                </span>
                <span className="text-base text-[var(--muted)]">/ {character.hp.max}</span>
                {character.hp.temp > 0 && (
                  <span className="text-sm font-semibold ml-1" style={{ color: 'var(--temp)' }}>
                    +{character.hp.temp} temp
                  </span>
                )}
              </div>
            </div>
            <div className="text-right font-mono text-xs text-[var(--muted)] tabular-nums">
              <div>Hit Dice</div>
              <div className="text-sm font-semibold text-[var(--text)] mt-0.5">
                {formatHitDiceSummary(getCharacterHitDicePools(character))}
              </div>
            </div>
          </div>

          <div className="w-full h-2.5 rounded-full bg-[var(--elevated)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{ width: `${hpPct}%`, backgroundColor: hpBarColor }}
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={hpAmount}
              onChange={(e) => setHpAmount(e.target.value)}
              aria-label="HP adjustment amount"
              className="codex-input w-20 px-2.5 py-2 font-mono text-sm text-center tabular-nums"
            />
            <button
              type="button"
              onClick={() => onChange(applyDamage(character, parsedAmount))}
              className="flex-1 py-2 px-3 rounded-lg text-xs font-semibold border border-[var(--crimson)]/50 text-[var(--crimson)] hover:bg-[var(--crimson)]/10 transition-colors whitespace-nowrap"
            >
              Damage
            </button>
            <button
              type="button"
              onClick={() => onChange(applyHealing(character, parsedAmount))}
              className="flex-1 py-2 px-3 rounded-lg text-xs font-semibold border border-[var(--health)]/50 text-[var(--health)] hover:bg-[var(--health)]/10 transition-colors whitespace-nowrap"
            >
              Heal
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...character,
                  hp: { ...character.hp, temp: Math.max(character.hp.temp, parsedAmount) },
                  updatedAt: new Date().toISOString(),
                })
              }
              className="flex-1 py-2 px-3 rounded-lg text-xs font-semibold border border-[var(--temp)]/50 text-[var(--temp)] hover:bg-[var(--temp)]/10 transition-colors whitespace-nowrap"
            >
              Temp
            </button>
          </div>
        </div>

        {/* AC, Speed, Initiative */}
        <div className="grid grid-cols-3 gap-3 lg:col-span-4">
          <button
            type="button"
            onClick={() => setAcEditorOpen(true)}
            className="codex-card p-4 flex flex-col items-center justify-center text-center hover:border-[var(--primary)] transition-colors"
          >
            <Shield className="w-4 h-4 text-[var(--primary)] mb-1" />
            <span className="font-mono text-3xl font-bold text-[var(--text)] tabular-nums">
              {ac.total}
            </span>
            <span className="text-xs text-[var(--muted)] mt-1">Armor Class</span>
            <span className="font-mono text-[11px] text-[var(--muted)] mt-0.5 tabular-nums">
              {ac.base}
              {ac.dexPart ? formatMod(ac.dexPart) : ''}
              {ac.bonus ? formatMod(ac.bonus) : ''}
              {ac.shield ? `+${ac.shield}s` : ''}
            </span>
          </button>

          <div className="codex-card p-4 flex flex-col items-center justify-center text-center">
            <Wind
              className="w-4 h-4 mb-1"
              style={{
                color: speedInfo.zeroReasons.length > 0 ? 'var(--crimson)' : 'var(--tertiary)',
              }}
            />
            <span
              className="font-mono text-3xl font-bold tabular-nums"
              style={{
                color: speedInfo.zeroReasons.length > 0 ? 'var(--crimson)' : 'var(--text)',
              }}
            >
              {speedInfo.speed}
            </span>
            <span className="text-xs text-[var(--muted)] mt-1">Speed (ft)</span>
            <span className="text-[11px] text-[var(--muted)] mt-0.5 truncate max-w-full">
              {speedInfo.zeroReasons.length > 0
                ? speedInfo.zeroReasons[0]
                : speedInfo.exhaustionPenalty > 0
                  ? `Base ${character.baseSpeed} (-${speedInfo.exhaustionPenalty})`
                  : `Base ${character.baseSpeed}`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onRollCheck('Initiative', initBonus)}
            className="codex-card p-4 flex flex-col items-center justify-center text-center hover:border-[var(--primary)] transition-colors"
          >
            <Zap className="w-4 h-4 text-[var(--primary)] mb-1" />
            <span className="font-mono text-3xl font-bold text-[var(--text)] tabular-nums">
              {formatMod(initBonus)}
            </span>
            <span className="text-xs text-[var(--muted)] mt-1">Initiative</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--primary)] mt-0.5">
              <Dices className="w-3 h-3" /> Roll
            </span>
          </button>
        </div>

        {/* Inspiration, Exhaustion, Death Saves */}
        <div className="codex-card p-4 lg:col-span-3 flex flex-col justify-between gap-3">
          {(() => {
            const inspMax = getHeroicInspirationMax(character);
            const inspCount = getHeroicInspirationCount(character);
            if (inspMax <= 1) {
              return (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChange(setHeroicInspirationCount(character, inspCount > 0 ? 0 : 1))
                    }
                    className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      inspCount > 0
                        ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]'
                        : 'border-[var(--border-strong)] text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Heroic Insp {inspCount > 0 ? 'Ready' : '—'}
                  </button>
                </div>
              );
            }
            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text)] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
                    Heroic Insp
                  </span>
                  <span className="font-mono text-xs text-[var(--muted)] tabular-nums">
                    {inspCount}/{inspMax}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1" role="group" aria-label="Heroic Inspiration stacks">
                    {Array.from({ length: inspMax }, (_, idx) => {
                      const pipValue = idx + 1;
                      const filled = pipValue <= inspCount;
                      return (
                        <button
                          key={pipValue}
                          type="button"
                          aria-label={`Heroic Inspiration stack ${pipValue}`}
                          aria-pressed={filled}
                          onClick={() =>
                            onChange(
                              setHeroicInspirationCount(
                                character,
                                filled && inspCount === pipValue ? pipValue - 1 : pipValue
                              )
                            )
                          }
                          className={`min-w-[30px] min-h-[30px] rounded-md border flex items-center justify-center transition-colors ${
                            filled
                              ? 'border-[var(--primary)] bg-[var(--primary)]/20 text-[var(--primary)]'
                              : 'border-[var(--border-strong)] text-[var(--muted)] hover:text-[var(--text)]'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={inspCount <= 0}
                      aria-label="Spend Heroic Inspiration"
                      onClick={() => onChange(setHeroicInspirationCount(character, inspCount - 1))}
                      className="codex-btn-ghost min-w-[28px] min-h-[28px] font-mono text-xs disabled:opacity-30"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      disabled={inspCount >= inspMax}
                      aria-label="Gain Heroic Inspiration"
                      onClick={() => onChange(setHeroicInspirationCount(character, inspCount + 1))}
                      className="codex-btn-ghost min-w-[28px] min-h-[28px] font-mono text-xs disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
            <div className="min-w-0">
              <div className="text-xs font-medium text-[var(--text)]">Exhaustion</div>
              <div className="font-mono text-[11px] tabular-nums">
                {character.exhaustion >= 6 ? (
                  <span className="font-semibold text-[var(--crimson)]">
                    Death (2024 rules)
                  </span>
                ) : character.exhaustion > 0 ? (
                  <span className="text-[var(--muted)]">
                    {exhPenalty} D20 · -{character.exhaustion * 5} ft
                  </span>
                ) : (
                  <span className="text-[var(--muted)]">None (2024 rules)</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Decrease exhaustion"
                disabled={character.exhaustion <= 0}
                onClick={() =>
                  onChange({
                    ...character,
                    exhaustion: Math.max(0, character.exhaustion - 1),
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="codex-btn-ghost w-8 h-8 font-mono disabled:opacity-35"
              >
                -
              </button>
              <span
                className="font-mono text-base font-bold w-5 text-center tabular-nums"
                style={{
                  color:
                    character.exhaustion >= 6
                      ? 'var(--crimson)'
                      : character.exhaustion > 0
                        ? 'var(--amber)'
                        : 'var(--text)',
                }}
              >
                {character.exhaustion}
              </span>
              <button
                type="button"
                aria-label="Increase exhaustion"
                disabled={character.exhaustion >= 6}
                onClick={() =>
                  onChange({
                    ...character,
                    exhaustion: Math.min(6, character.exhaustion + 1),
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="codex-btn-ghost w-8 h-8 font-mono disabled:opacity-35"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
            <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
              <Skull className="w-3.5 h-3.5" />
              <span>Death Saves</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-0.5" title="Successes">
                {[1, 2, 3].map((n) => (
                  <button
                    key={`s-${n}`}
                    type="button"
                    aria-label={`Death save success ${n}`}
                    onClick={() => setDeathSave('successes', n)}
                    className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-full hover:bg-[var(--hover)] transition-colors"
                  >
                    <span
                      className="w-5 h-5 rounded-full border transition-colors"
                      style={{
                        borderColor: 'var(--health)',
                        backgroundColor:
                          character.deathSaves.successes >= n ? 'var(--health)' : 'transparent',
                      }}
                    />
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-0.5" title="Failures">
                {[1, 2, 3].map((n) => (
                  <button
                    key={`f-${n}`}
                    type="button"
                    aria-label={`Death save failure ${n}`}
                    onClick={() => setDeathSave('failures', n)}
                    className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-full hover:bg-[var(--hover)] transition-colors"
                  >
                    <span
                      className="w-5 h-5 rounded-full border transition-colors"
                      style={{
                        borderColor: 'var(--crimson)',
                        backgroundColor:
                          character.deathSaves.failures >= n ? 'var(--crimson)' : 'transparent',
                      }}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Ability Scores */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {ABILITIES.map(({ key, label, short }) => {
          const score = character.abilities[key];
          const mod = getAbilityMod(score);
          return (
            <div
              key={key}
              className="codex-card p-3.5 flex flex-col items-center text-center gap-1.5"
            >
              <span className="text-xs font-medium text-[var(--muted)]">{label}</span>
              <button
                type="button"
                onClick={() => onRollCheck(`${label} Check`, mod)}
                className="font-mono text-3xl font-bold text-[var(--primary)] hover:opacity-80 tabular-nums transition-opacity leading-none py-1"
                title={`Roll ${label} check (${formatMod(mod)})`}
              >
                {formatMod(mod)}
              </button>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={score}
                  onChange={(e) => updateAbilityScore(key, Number(e.target.value))}
                  aria-label={`${short} score`}
                  className="codex-input w-14 py-1 text-center font-mono text-sm tabular-nums"
                />
              </div>
            </div>
          );
        })}
      </section>

      {/* Saves + Skills + Conditions */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Saving Throws & 2024 Conditions */}
        <div className="lg:col-span-5 space-y-5">
          <div className="codex-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-semibold text-[var(--text)]">
                Saving Throws
              </h2>
              <span className="text-xs text-[var(--muted)]">Tap bonus to roll</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ABILITIES.map(({ key, label }) => {
                const prof = character.saves[key];
                const bonus = getSaveBonus(character, key);
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--elevated)]/40 hover:border-[var(--border-strong)] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSave(key)}
                      className="flex items-center gap-2 text-left min-w-0"
                      title="Toggle proficiency"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border shrink-0 transition-colors"
                        style={{
                          borderColor: prof ? 'var(--primary)' : 'var(--muted)',
                          backgroundColor: prof ? 'var(--primary)' : 'transparent',
                        }}
                      />
                      <span className="text-xs font-medium text-[var(--text)] truncate">
                        {label}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRollCheck(`${label} Save`, bonus)}
                      className="font-mono text-sm font-semibold text-[var(--primary)] hover:underline tabular-nums ml-2"
                    >
                      {formatMod(bonus)}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-[var(--border)] grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[11px] text-[var(--muted)]">Passive Per</div>
                <div className="font-mono text-sm font-semibold text-[var(--text)] tabular-nums">
                  {getPassiveScore(character, 'perception')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--muted)]">Passive Inv</div>
                <div className="font-mono text-sm font-semibold text-[var(--text)] tabular-nums">
                  {getPassiveScore(character, 'investigation')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--muted)]">Passive Ins</div>
                <div className="font-mono text-sm font-semibold text-[var(--text)] tabular-nums">
                  {getPassiveScore(character, 'insight')}
                </div>
              </div>
            </div>
          </div>

          <div className="codex-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-semibold text-[var(--text)]">
                Conditions (2024)
              </h2>
              {character.conditions.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...character,
                      conditions: [],
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="text-xs text-[var(--muted)] hover:text-[var(--crimson)]"
                >
                  Clear all ({character.conditions.length})
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
              {CONDITIONS_2024.map((cond) => {
                const active = character.conditions.includes(cond.name);
                return (
                  <button
                    key={cond.name}
                    type="button"
                    onClick={() => toggleCondition(cond.name)}
                    onMouseEnter={() => setActiveConditionHelp(cond.name)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium text-left flex items-center justify-between gap-1.5 transition-colors ${
                      active
                        ? cond.setsSpeedZero
                          ? 'border-[var(--crimson)] bg-[var(--crimson)]/15 text-[var(--crimson)]'
                          : 'border-[var(--amber)] bg-[var(--amber)]/15 text-[var(--amber)]'
                        : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]'
                    }`}
                  >
                    <span className="truncate">{cond.name}</span>
                    {cond.setsSpeedZero && (
                      <span className="font-mono text-[10px] opacity-80 shrink-0">0 ft</span>
                    )}
                  </button>
                );
              })}
            </div>
            {activeConditionHelp && (
              <div className="mt-3 pt-3 border-t border-[var(--border)] text-xs text-[var(--muted)]">
                <strong className="text-[var(--text)]">{activeConditionHelp}:</strong>{' '}
                {CONDITIONS_2024.find((c) => c.name === activeConditionHelp)?.summary}
              </div>
            )}
          </div>

          <div className="codex-card p-5 space-y-2 text-xs">
            <h2 className="font-display text-base font-semibold text-[var(--text)] mb-2">
              Senses &amp; Proficiencies
            </h2>
            <div>
              <span className="text-[var(--muted)]">Senses: </span>
              <span className="text-[var(--text)]">{character.senses || '—'}</span>
            </div>
            <div>
              <span className="text-[var(--muted)]">Languages: </span>
              <span className="text-[var(--text)]">{character.languages || '—'}</span>
            </div>
            <div>
              <span className="text-[var(--muted)]">Proficiencies: </span>
              <span className="text-[var(--text)]">{character.proficiencies || '—'}</span>
            </div>
          </div>
        </div>

        {/* 18 Skills */}
        <div className="codex-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-base font-semibold text-[var(--text)]">
              Skills (18)
            </h2>
            <span className="text-xs text-[var(--muted)]">
              Click dot: None · Proficient · Expertise
            </span>
          </div>

          <div className="divide-y divide-[var(--border)]">
            {SKILLS.map((skill) => {
              const level = character.skills[skill.key] ?? 'none';
              const bonus = getSkillBonus(character, skill.key);
              return (
                <div
                  key={skill.key}
                  className="flex items-center justify-between gap-3 py-2 min-h-[42px]"
                >
                  <button
                    type="button"
                    onClick={() => cycleSkill(skill.key)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left hover:text-[var(--primary)] transition-colors"
                    aria-label={`${skill.label} proficiency: ${level}`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border shrink-0 flex items-center justify-center transition-colors"
                      style={{
                        borderColor:
                          level === 'expertise'
                            ? 'var(--primary)'
                            : level === 'proficient'
                              ? 'var(--tertiary)'
                              : 'var(--border-strong)',
                        backgroundColor:
                          level === 'expertise'
                            ? 'var(--primary)'
                            : level === 'proficient'
                              ? 'var(--tertiary)'
                              : 'transparent',
                      }}
                    >
                      {level === 'expertise' && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary-fg)]" />
                      )}
                    </span>
                    <span className="text-sm text-[var(--text)] truncate">{skill.label}</span>
                    <span className="text-xs text-[var(--muted)] uppercase shrink-0">
                      {skill.ability}
                    </span>
                    {level !== 'none' && (
                      <span className="text-[11px] text-[var(--muted)] hidden sm:inline shrink-0">
                        · {level === 'expertise' ? 'Expertise' : 'Proficient'}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRollCheck(`${skill.label} (${skill.ability.toUpperCase()})`, bonus)}
                    className="font-mono text-sm font-semibold tabular-nums min-w-[44px] py-1 px-2 rounded-md text-right text-[var(--primary)] hover:bg-[var(--hover)] transition-colors"
                  >
                    {formatMod(bonus)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AC Breakdown Editor Modal */}
      <Modal
        open={acEditorOpen}
        onClose={() => setAcEditorOpen(false)}
        title="Armor Class Breakdown"
        subtitle={`Current total: ${ac.total}`}
        footer={
          <button
            type="button"
            onClick={() => setAcEditorOpen(false)}
            className="codex-btn-primary px-4 py-2 text-sm"
          >
            Done
          </button>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Base AC</span>
              <input
                type="number"
                value={character.ac.base}
                onChange={(e) =>
                  onChange({
                    ...character,
                    ac: { ...character.ac, base: Number(e.target.value) || 0 },
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Bonus</span>
              <input
                type="number"
                value={character.ac.bonus}
                onChange={(e) =>
                  onChange({
                    ...character,
                    ac: { ...character.ac, bonus: Number(e.target.value) || 0 },
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Shield</span>
              <input
                type="number"
                value={character.ac.shield}
                onChange={(e) =>
                  onChange({
                    ...character,
                    ac: { ...character.ac, shield: Number(e.target.value) || 0 },
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
          </div>
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={character.ac.addDex}
              onChange={(e) =>
                onChange({
                  ...character,
                  ac: { ...character.ac, addDex: e.target.checked },
                  updatedAt: new Date().toISOString(),
                })
              }
            />
            <span>Add Dexterity modifier ({formatMod(getAbilityMod(character.abilities.dex))})</span>
          </label>
          {character.ac.addDex && (
            <label className="block">
              <span className="text-xs text-[var(--muted)]">DEX Modifier Cap</span>
              <select
                value={character.ac.dexCap === null ? 'none' : String(character.ac.dexCap)}
                onChange={(e) =>
                  onChange({
                    ...character,
                    ac: {
                      ...character.ac,
                      dexCap: e.target.value === 'none' ? null : Number(e.target.value),
                    },
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="codex-input w-full px-3 py-2 mt-1 text-sm"
              >
                <option value="none">Uncapped (Light armor / Unarmored / Mage Armor)</option>
                <option value="2">Max +2 (Medium armor)</option>
                <option value="0">No DEX (Heavy armor)</option>
              </select>
            </label>
          )}
          <div className="pt-3 border-t border-[var(--border)] font-mono text-xs text-[var(--muted)] tabular-nums">
            Formula: {ac.base} (base) + {ac.dexPart} (DEX) + {ac.bonus} (bonus) + {ac.shield}{' '}
            (shield) = <strong className="text-[var(--text)]">{ac.total}</strong>
          </div>
        </div>
      </Modal>
    </div>
  );
}
