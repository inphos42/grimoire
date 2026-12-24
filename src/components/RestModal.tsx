import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { Character } from '../types/dnd';
import { formatMod, getAbilityMod } from '../engine/rules';
import { formatHitDiceSummary, getCharacterHitDicePools } from '../engine/multiclass';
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
  onConfirmShortRest: (
    spent: number,
    healed: number,
    summary: string,
    spentByDie?: Record<number, number>
  ) => void;
  onConfirmLongRest: () => void;
}) {
  const pools = getCharacterHitDicePools(character);
  const [spendByDie, setSpendByDie] = useState<Record<number, number>>({});
  const [lastSummary, setLastSummary] = useState<string | null>(null);

  useEffect(() => {
    if (type === 'short') {
      const firstAvail = pools.find((p) => p.current > 0);
      setSpendByDie(firstAvail ? { [firstAvail.die]: 1 } : {});
      setLastSummary(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, character.id]);

  if (!type) return null;

  const conMod = getAbilityMod(character.abilities.con);
  const shortResources = character.resources.filter((r) => r.recharge === 'Short');
  const longResources = character.resources.filter(
    (r) => r.recharge === 'Short' || r.recharge === 'Long' || r.recharge === 'Daily'
  );

  if (type === 'short') {
    const normalizedSpend: Record<number, number> = {};
    let totalToSpend = 0;
    for (const pool of pools) {
      const val = Math.min(pool.current, Math.max(0, spendByDie[pool.die] ?? 0));
      normalizedSpend[pool.die] = val;
      totalToSpend += val;
    }

    const handleRollAndApply = () => {
      if (totalToSpend === 0) {
        onConfirmShortRest(0, 0, 'Short Rest complete (no Hit Dice spent).', normalizedSpend);
        setLastSummary(null);
        onClose();
        return;
      }

      let healedTotal = 0;
      const parts: string[] = [];
      for (const pool of pools) {
        const count = normalizedSpend[pool.die] ?? 0;
        if (count <= 0) continue;
        const res = rollHitDiceRecovery(pool.die, count, conMod);
        healedTotal += res.total;
        parts.push(`${count}d${pool.die} [${res.rolls.join(', ')}]`);
      }

      const rollNote = `Spent ${parts.join(' + ')} (${formatMod(conMod)} CON/die) → +${healedTotal} HP`;
      setLastSummary(rollNote);
      onConfirmShortRest(totalToSpend, healedTotal, rollNote, normalizedSpend);
    };

    return (
      <Modal
        open
        onClose={() => {
          setLastSummary(null);
          onClose();
        }}
        title="Short Rest"
        subtitle="1 hour of quiet recovery"
        footer={
          <>
            <button type="button" onClick={onClose} className="codex-btn-ghost px-4 py-2 text-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRollAndApply}
              className="codex-btn-primary px-4 py-2 text-sm inline-flex items-center gap-2"
            >
              <Sun className="w-4 h-4" />
              {lastSummary
                ? 'Roll Again & Rest'
                : totalToSpend > 0
                  ? `Roll ${totalToSpend} Hit ${totalToSpend === 1 ? 'Die' : 'Dice'} & Rest`
                  : 'Finish Short Rest'}
            </button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="codex-elevated p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--text)]">Hit Dice Recovery</span>
              <span className="font-mono text-xs text-[var(--muted)] tabular-nums">
                {formatMod(conMod)} CON per die
              </span>
            </div>

            <div className="space-y-2.5">
              {pools.map((pool) => {
                const count = normalizedSpend[pool.die] ?? 0;
                return (
                  <div
                    key={pool.die}
                    className="flex items-center justify-between gap-3 pt-2 first:pt-0 border-t border-[var(--border)] first:border-t-0"
                  >
                    <div>
                      <div className="font-mono text-sm font-semibold text-[var(--text)] tabular-nums">
                        d{pool.die} Pool
                      </div>
                      <div className="font-mono text-xs text-[var(--muted)] tabular-nums">
                        {pool.current} / {pool.max} available
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        aria-label={`Spend fewer d${pool.die}`}
                        disabled={count <= 0}
                        onClick={() =>
                          setSpendByDie((prev) => ({
                            ...prev,
                            [pool.die]: Math.max(0, count - 1),
                          }))
                        }
                        className="codex-btn-ghost w-9 h-9 font-mono text-base disabled:opacity-40"
                      >
                        -
                      </button>
                      <span className="font-mono text-base font-semibold w-12 text-center tabular-nums text-[var(--text)]">
                        {count}d{pool.die}
                      </span>
                      <button
                        type="button"
                        aria-label={`Spend more d${pool.die}`}
                        disabled={count >= pool.current}
                        onClick={() =>
                          setSpendByDie((prev) => ({
                            ...prev,
                            [pool.die]: Math.min(pool.current, count + 1),
                          }))
                        }
                        className="codex-btn-ghost w-9 h-9 font-mono text-base disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {lastSummary && (
              <div className="pt-2 border-t border-[var(--border)] text-xs font-mono text-[var(--health)] tabular-nums">
                {lastSummary}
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
                shortResources.map((r) => {
                  const nextVal =
                    r.shortRestRecovery !== undefined
                      ? Math.min(r.max, r.current + Math.max(0, Math.floor(r.shortRestRecovery)))
                      : r.max;
                  return (
                    <li key={r.id}>
                      {r.name} ({r.current} → {nextVal}
                      {r.shortRestRecovery !== undefined ? `, +${r.shortRestRecovery} on Short Rest` : ''})
                    </li>
                  );
                })
              ) : (
                <li>No short-rest class resources tracked.</li>
              )}
            </ul>
          </div>
        </div>
      </Modal>
    );
  }

  const cannotLongRest = character.hp.current <= 0;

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
            disabled={cannotLongRest}
            onClick={() => {
              onConfirmLongRest();
              onClose();
            }}
            className="codex-btn-primary px-4 py-2 text-sm inline-flex items-center gap-2 disabled:opacity-40"
          >
            <Moon className="w-4 h-4" />
            Take Long Rest
          </button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-[var(--muted)]">
        {cannotLongRest && (
          <div className="codex-elevated p-3 border border-[var(--crimson)]/50 text-xs text-[var(--crimson)]">
            A character must have at least <strong>1 HP</strong> to begin a Long Rest (2024 PHB).
            Stabilize and heal first.
          </div>
        )}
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
            <span className="font-mono text-[var(--text)] tabular-nums">
              {formatHitDiceSummary(pools)}
            </span>{' '}
            →{' '}
            <span className="font-mono text-[var(--health)] tabular-nums">
              {pools.map((p) => `${p.max}d${p.die}`).join(' · ')}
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
