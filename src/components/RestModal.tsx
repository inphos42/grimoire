import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { Character } from '../types/dnd';
import { formatMod, getAbilityMod } from '../engine/rules';
import { rollHitDiceRecovery } from '../engine/dice';
import { Modal } from './Modal';

export function RestModal({
  type,
  character,
  onClose,
  onConfirmShortRest,
  onConfirmLongRest,
}: {
  type: 'short' | 'long' | null;
  character: Character;
  onClose: () => void;
  onConfirmShortRest: (spent: number, healed: number, summary: string) => void;
  onConfirmLongRest: () => void;
}) {
  const [diceToSpend, setDiceToSpend] = useState(1);
  const [lastRoll, setLastRoll] = useState<{
    rolls: number[];
    perDieTotals: number[];
    total: number;
  } | null>(null);

  if (!type) return null;

  const conMod = getAbilityMod(character.abilities.con);
  const shortResources = character.resources.filter((r) => r.recharge === 'Short');
  const longResources = character.resources.filter(
    (r) => r.recharge === 'Short' || r.recharge === 'Long' || r.recharge === 'Daily'
  );

  if (type === 'short') {
    const maxSpend = character.hitDice.current;
    const clampedSpend = Math.min(maxSpend, Math.max(0, diceToSpend));

    const handleRollAndApply = () => {
      if (clampedSpend === 0) {
        onConfirmShortRest(0, 0, 'Short Rest complete (no Hit Dice spent).');
        setLastRoll(null);
        onClose();
        return;
      }
      const res = rollHitDiceRecovery(character.hitDice.die, clampedSpend, conMod);
      setLastRoll(res);
      onConfirmShortRest(
        clampedSpend,
        res.total,
        `Spent ${clampedSpend}d${character.hitDice.die} (${res.rolls.join(', ')}) ${formatMod(conMod)} CON/die → +${res.total} HP`
      );
    };

    return (
      <Modal
        open
        onClose={() => {
          setLastRoll(null);
          onClose();
        }}
        title="Short Rest"
        subtitle="1 hour of quiet recovery"
        footer={
          <>
            <button type="button" onClick={onClose} className="codex-btn-ghost px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="button" onClick={handleRollAndApply} className="codex-btn-primary px-4 py-2 text-sm inline-flex items-center gap-2">
              <Sun className="w-4 h-4" />
              {lastRoll ? 'Roll Again & Rest' : clampedSpend > 0 ? `Roll ${clampedSpend}d${character.hitDice.die} & Rest` : 'Finish Short Rest'}
            </button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="codex-elevated p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[var(--text)]">Hit Dice Recovery</span>
              <span className="font-mono text-xs text-[var(--muted)] tabular-nums">
                {character.hitDice.current} / {character.hitDice.max} d{character.hitDice.die} available
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={clampedSpend <= 0}
                onClick={() => setDiceToSpend(Math.max(0, clampedSpend - 1))}
                className="codex-btn-ghost w-10 h-10 font-mono text-lg disabled:opacity-40"
              >
                -
              </button>
              <div className="flex-1 text-center font-mono tabular-nums">
                <div className="text-xl font-semibold text-[var(--text)]">
                  {clampedSpend}d{character.hitDice.die}
                </div>
                <div className="text-xs text-[var(--muted)]">
                  {formatMod(conMod)} CON per die
                </div>
              </div>
              <button
                type="button"
                disabled={clampedSpend >= maxSpend}
                onClick={() => setDiceToSpend(Math.min(maxSpend, clampedSpend + 1))}
                className="codex-btn-ghost w-10 h-10 font-mono text-lg disabled:opacity-40"
              >
                +
              </button>
            </div>
            {lastRoll && (
              <div className="pt-2 border-t border-[var(--border)] text-xs font-mono text-[var(--health)] tabular-nums">
                Rolled [{lastRoll.rolls.join(', ')}] → healed {lastRoll.total} HP
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <h3 className="font-medium text-[var(--text)]">Restored on Short Rest</h3>
            <ul className="text-xs text-[var(--muted)] space-y-1 list-disc pl-5">
              {character.spellcasting.pactMagic.max > 0 && (
                <li>
                  Pact Magic slots ({character.spellcasting.pactMagic.max} × Level{' '}
                  {character.spellcasting.pactMagic.level})
                </li>
              )}
              {shortResources.length > 0 ? (
                shortResources.map((r) => (
                  <li key={r.id}>
                    {r.name} ({r.current} → {r.max})
                  </li>
                ))
              ) : (
                <li>No short-rest class resources tracked.</li>
              )}
            </ul>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Long Rest (2024 Rules)"
      subtitle="8 hours of sleep or 4-hour Elven Trance"
      footer={
        <>
          <button type="button" onClick={onClose} className="codex-btn-ghost px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirmLongRest();
              onClose();
            }}
            className="codex-btn-primary px-4 py-2 text-sm inline-flex items-center gap-2"
          >
            <Moon className="w-4 h-4" />
            Take Long Rest
          </button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-[var(--muted)]">
        <p className="text-[var(--text)]">
          Taking a Long Rest applies the D&amp;D 2024 Player’s Handbook recovery rules:
        </p>
        <ul className="space-y-2 list-disc pl-5">
          <li>
            Restores Hit Points to maximum ({character.hp.current} →{' '}
            <span className="font-mono text-[var(--health)] tabular-nums">{character.hp.max}</span>).
          </li>
          <li>
            Restores <strong className="text-[var(--text)]">all</strong> expended Hit Dice (
            {character.hitDice.current} →{' '}
            <span className="font-mono text-[var(--text)] tabular-nums">
              {character.hitDice.max}d{character.hitDice.die}
            </span>
            ).
          </li>
          <li>Restores all Spell Slots and Pact Magic slots.</li>
          <li>
            Recharges {longResources.length} Short / Long / Daily{' '}
            {longResources.length === 1 ? 'resource' : 'resources'}.
          </li>
          <li>Clears Temporary HP, Death Save marks, and active Concentration.</li>
          <li>
            Lowers Exhaustion by 1 ({character.exhaustion} →{' '}
            <span className="font-mono text-[var(--text)] tabular-nums">
              {Math.max(0, character.exhaustion - 1)}
            </span>
            ).
          </li>
        </ul>
      </div>
    </Modal>
  );
}
