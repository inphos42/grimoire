import { useState } from 'react';
import { Dices, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import type { DiceRollResult, RollMode } from '../types/dnd';
import { isValidDiceExpression } from '../engine/dice';
import { buildRerollFormula } from '../engine/characterService';

const QUICK_DICE = [4, 6, 8, 10, 12, 20, 100];

export function RollBanner({
  roll,
  onDismiss,
  onOpenTray,
  heroicInspirationCount = 0,
  onSpendInspirationReroll,
}: {
  roll: DiceRollResult | null;
  onDismiss: () => void;
  onOpenTray: () => void;
  heroicInspirationCount?: number;
  onSpendInspirationReroll?: (roll: DiceRollResult) => void;
}) {
  if (!roll) return null;

  const accentColor = roll.isCrit
    ? 'var(--crit)'
    : roll.isFumble
      ? 'var(--fumble)'
      : 'var(--primary)';

  const badgeText = roll.isCrit
    ? 'Critical'
    : roll.isFumble
      ? 'Fumble'
      : roll.mode === 'advantage'
        ? 'Advantage'
        : roll.mode === 'disadvantage'
          ? 'Disadvantage'
          : null;

  const canSpendInsp = heroicInspirationCount > 0 && Boolean(onSpendInspirationReroll);

  return (
    <div
      className="fixed top-4 left-1/2 z-50 w-[min(94vw,460px)] animate-banner-in"
      style={{ transform: 'translateX(-50%)' }}
      role="status"
      aria-live="polite"
    >
      <div
        className="flex flex-col gap-2 px-4 py-3 rounded-xl bg-[var(--surface)] border shadow-2xl"
        style={{
          borderColor: accentColor,
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenTray}
            className="flex items-center gap-3.5 flex-1 min-w-0 text-left"
          >
            <div
              className="w-12 h-12 rounded-lg flex items-center justify-center font-mono text-2xl font-bold tabular-nums shrink-0 border"
              style={{
                color: accentColor,
                borderColor: accentColor,
                backgroundColor: 'var(--elevated)',
              }}
            >
              {roll.total}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium text-sm text-[var(--text)] truncate">
                  {roll.label}
                </span>
                {badgeText && (
                  <span
                    className="text-xs font-semibold shrink-0"
                    style={{ color: accentColor }}
                  >
                    · {badgeText}
                  </span>
                )}
              </div>
              <div className="font-mono text-xs text-[var(--muted)] truncate mt-0.5 tabular-nums">
                {roll.formula} → {roll.breakdown}
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss roll result"
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canSpendInsp && onSpendInspirationReroll && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
            <span className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
              Heroic Insp available: {heroicInspirationCount}
            </span>
            <button
              type="button"
              onClick={() => onSpendInspirationReroll(roll)}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] hover:bg-[var(--primary)]/25 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Spend Insp to Reroll
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function FloatingDiceButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open Dice Tray"
      className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 h-13 w-13 rounded-full flex items-center justify-center shadow-xl border border-[var(--primary)]/40 transition-transform duration-150 hover:scale-105 active:scale-95 codex-btn-primary"
      style={{ boxShadow: 'var(--shadow-soft)' }}
    >
      <Dices className="w-6 h-6" />
    </button>
  );
}

export function DiceTrayDrawer({
  open,
  onClose,
  mode,
  onModeChange,
  exhaustion,
  applyExhaustion,
  onToggleExhaustion,
  history,
  onRollFormula,
  onClearHistory,
}: {
  open: boolean;
  onClose: () => void;
  mode: RollMode;
  onModeChange: (m: RollMode) => void;
  exhaustion: number;
  applyExhaustion: boolean;
  onToggleExhaustion: () => void;
  history: DiceRollResult[];
  onRollFormula: (formula: string, label?: string) => void;
  onClearHistory: () => void;
}) {
  const [formula, setFormula] = useState('1d20');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidDiceExpression(formula)) {
      setError('Invalid expression. Try 2d6+3, 4d6kh3, or 1d20+5.');
      return;
    }
    setError(null);
    onRollFormula(formula, 'Custom Roll');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full md:w-[420px] md:mr-6 md:mb-6 max-h-[82vh] flex flex-col rounded-t-2xl md:rounded-2xl bg-[var(--surface)] border border-[var(--border-strong)] shadow-2xl overflow-hidden animate-drawer-in"
        role="dialog"
        aria-modal="true"
        aria-label="Dice Tray"
      >
        <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mt-2.5 md:hidden" />

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border)]">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text)]">
              Dice Tray
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Supports multi-term &amp; keep modifiers (e.g. 4d6kh3)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dice Tray"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {/* Roll Mode Segmented Control */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg p-1 bg-[var(--elevated)] border border-[var(--border)] flex-1">
              {(['normal', 'advantage', 'disadvantage'] as RollMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onModeChange(m)}
                  className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap capitalize ${
                    mode === m
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {m === 'advantage' ? 'Adv' : m === 'disadvantage' ? 'Disadv' : 'Normal'}
                </button>
              ))}
            </div>
            {exhaustion > 0 && (
              <button
                type="button"
                onClick={onToggleExhaustion}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors whitespace-nowrap ${
                  applyExhaustion
                    ? 'border-[var(--amber)] text-[var(--amber)] bg-[var(--elevated)]'
                    : 'border-[var(--border)] text-[var(--muted)]'
                }`}
              >
                Exh -{exhaustion * 2} {applyExhaustion ? 'On' : 'Off'}
              </button>
            )}
          </div>

          {/* Quick Polyhedral Dice */}
          <div className="grid grid-cols-7 gap-1.5">
            {QUICK_DICE.map((sides) => (
              <button
                key={sides}
                type="button"
                onClick={() => onRollFormula(`1d${sides}`, `d${sides}`)}
                className="min-h-[42px] rounded-lg border border-[var(--border-strong)] bg-[var(--elevated)] hover:border-[var(--primary)] hover:text-[var(--primary)] font-mono text-xs font-semibold tabular-nums transition-colors"
              >
                d{sides}
              </button>
            ))}
          </div>

          {/* Formula Input */}
          <form onSubmit={handleSubmit} className="space-y-1.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={formula}
                onChange={(e) => {
                  setFormula(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. 2d6+3, 4d6kh3"
                className="codex-input flex-1 px-3 py-2 font-mono text-sm"
                aria-label="Dice expression"
              />
              <button
                type="submit"
                className="codex-btn-primary px-4 py-2 text-sm whitespace-nowrap shrink-0"
              >
                Roll
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
              <span>Presets:</span>
              {['4d6kh3', '2d6+4', '8d6'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setFormula(preset);
                    setError(null);
                    onRollFormula(preset, preset);
                  }}
                  className="font-mono hover:text-[var(--primary)] underline decoration-[var(--border-strong)] underline-offset-2"
                >
                  {preset}
                </button>
              ))}
            </div>
            {error && <p className="text-xs text-[var(--crimson)]">{error}</p>}
          </form>

          {/* History */}
          <div className="pt-2 border-t border-[var(--border)]">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display text-sm font-semibold text-[var(--text)]">
                Roll History
              </h3>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--crimson)] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-[var(--muted)] py-6 text-center">
                No rolls yet. Tap any stat, attack, spell, or die above to roll.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)] max-h-[260px] overflow-y-auto pr-1">
                {history.map((item) => {
                  const valColor = item.isCrit
                    ? 'var(--crit)'
                    : item.isFumble
                      ? 'var(--fumble)'
                      : 'var(--text)';
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-[var(--text)] truncate">
                          <span className="truncate">{item.label}</span>
                          {item.isCrit && (
                            <span className="text-xs text-[var(--crit)]">· Crit</span>
                          )}
                          {item.isFumble && (
                            <span className="text-xs text-[var(--fumble)]">· Fumble</span>
                          )}
                        </div>
                        <div className="font-mono text-xs text-[var(--muted)] truncate tabular-nums">
                          {item.timestamp} · {item.formula} → {item.breakdown}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="font-mono text-lg font-bold tabular-nums min-w-[2.2rem] text-right"
                          style={{ color: valColor }}
                        >
                          {item.total}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRollFormula(buildRerollFormula(item), item.label)}
                          aria-label={`Reroll ${item.label}`}
                          className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--primary)] hover:bg-[var(--hover)]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
