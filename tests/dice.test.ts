import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidDiceExpression,
  parseDiceExpression,
  rollD20Check,
  rollExpression,
  rollHitDiceRecovery,
} from '../src/engine/dice';
import {
  createSequentialIdGenerator,
  createStubClock,
  createStubRng,
} from './helpers/doubles';

describe('dice engine (London-style collaborator verification)', () => {
  it('validates and rejects dice expressions cleanly', () => {
    assert.equal(isValidDiceExpression('2d6+3'), true);
    assert.equal(isValidDiceExpression('4d6kh3'), true);
    assert.equal(isValidDiceExpression(' 1d20 + 1d4 - 2 '), true);
    assert.equal(isValidDiceExpression('d20'), true);
    assert.equal(isValidDiceExpression(''), false);
    assert.equal(isValidDiceExpression('not-dice'), false);
    assert.equal(isValidDiceExpression('1d1'), false); // die must have >= 2 sides
    assert.equal(parseDiceExpression('999d6'), null); // exceeds cap
  });

  it('evaluates multi-term expressions using injected RNG, clock, and idGenerator', () => {
    const { rng, calls } = createStubRng([4, 6, 3]);
    const clock = createStubClock('2026-12-24T12:00:00.000Z', '12:34');
    const ids = createSequentialIdGenerator();

    const result = rollExpression('2d6+1d4-2', {
      label: 'Flaming Slash',
      deps: { rng, clock: clock.clock, idGenerator: ids.idGenerator },
    });

    assert.ok(result);
    assert.equal(result.id, 'roll-1');
    assert.equal(result.timestamp, '12:34');
    assert.equal(result.label, 'Flaming Slash');
    assert.equal(result.total, 4 + 6 + 3 - 2);
    assert.equal(result.flatBonus, -2);
    assert.equal(result.isCrit, false);
    assert.equal(result.isFumble, false);
    assert.equal(result.breakdown, '[4, 6] + [3] - 2');
    assert.deepEqual(
      calls.map((c) => [c.min, c.max]),
      [
        [1, 6],
        [1, 6],
        [1, 4],
      ]
    );
  });

  it('keeps highest dice for 4d6kh3 and marks dropped die in breakdown', () => {
    const { rng } = createStubRng([2, 6, 4, 5]);
    const res = rollExpression('4d6kh3', { deps: { rng } });
    assert.ok(res);
    assert.equal(res.total, 15);
    assert.deepEqual(res.terms[0].keptIndices, [1, 2, 3]);
    assert.equal(res.breakdown, '[~2~, 6, 4, 5]');
  });

  it('rolls twice on Advantage/Disadvantage and detects Crit/Fumble with exhaustion applied', () => {
    const advStub = createStubRng([7, 20]);
    const advRes = rollD20Check('Athletics', 5, {
      mode: 'advantage',
      exhaustion: 1,
      deps: { rng: advStub.rng },
    });
    assert.equal(advStub.calls.length, 2);
    assert.deepEqual(advRes.d20Pair, [7, 20]);
    assert.equal(advRes.naturalD20, 20);
    assert.equal(advRes.isCrit, true);
    assert.equal(advRes.isFumble, false);
    assert.equal(advRes.exhaustionPenalty, -2);
    assert.equal(advRes.total, 23); // 20 + 5 - 2
    assert.equal(advRes.formula, '1d20+5-2');

    const disStub = createStubRng([14, 1]);
    const disRes = rollD20Check('Stealth', 3, {
      mode: 'disadvantage',
      deps: { rng: disStub.rng },
    });
    assert.equal(disStub.calls.length, 2);
    assert.deepEqual(disRes.d20Pair, [14, 1]);
    assert.equal(disRes.naturalD20, 1);
    assert.equal(disRes.isCrit, false);
    assert.equal(disRes.isFumble, true);
    assert.equal(disRes.total, 4);
  });

  it('detects crits and fumbles for typed 2d20kh1 and 2d20kl1 expressions', () => {
    const khStub = createStubRng([6, 20]);
    const kh = rollExpression('2d20kh1+5', { deps: { rng: khStub.rng } });
    assert.ok(kh);
    assert.equal(kh.naturalD20, 20);
    assert.deepEqual(kh.d20Pair, [6, 20]);
    assert.equal(kh.isCrit, true);
    assert.equal(kh.isFumble, false);
    assert.equal(kh.total, 25);

    const klStub = createStubRng([18, 1]);
    const kl = rollExpression('2d20kl1+3', { deps: { rng: klStub.rng } });
    assert.ok(kl);
    assert.equal(kl.naturalD20, 1);
    assert.deepEqual(kl.d20Pair, [18, 1]);
    assert.equal(kl.isCrit, false);
    assert.equal(kl.isFumble, true);
    assert.equal(kl.total, 4);
  });

  it('clamps out-of-range exhaustion levels in rollD20Check via shared rules helper', () => {
    const highStub = createStubRng([15]);
    const high = rollD20Check('Check', 0, { exhaustion: 9, deps: { rng: highStub.rng } });
    assert.equal(high.exhaustionPenalty, -12);
    assert.equal(high.total, 3);

    const negStub = createStubRng([15]);
    const neg = rollD20Check('Check', 0, { exhaustion: -2, deps: { rng: negStub.rng } });
    assert.equal(neg.exhaustionPenalty, 0);
    assert.equal(neg.total, 15);
  });

  it('clamps each Hit Die recovery roll to at least 1 HP', () => {
    const { rng, calls } = createStubRng([1, 5]);
    const recovery = rollHitDiceRecovery(8, 2, -2, { rng });
    assert.deepEqual(recovery.rolls, [1, 5]);
    assert.deepEqual(recovery.perDieTotals, [1, 3]);
    assert.equal(recovery.total, 4);
    assert.equal(calls.length, 2);
  });
});
