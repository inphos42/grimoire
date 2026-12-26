import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDamage,
  applyHealing,
  applyLongRest,
  getEffectiveSpeed,
  getExhaustionD20Penalty,
  getProficiencyBonus,
  isSafeImageUrl,
  SPEED_ZERO_CONDITIONS,
} from '../src/engine/rules';
import { rollExpression, rollHitDiceRecovery } from '../src/engine/dice';
import { exportFightClubXml } from '../src/engine/importExport';
import { aCharacter } from './helpers/builders';

const TRIALS = 100;

function createSeededRng(seed = 42) {
  let state = seed >>> 0;
  return {
    nextFloat(): number {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 0x100000000;
    },
    nextInt(min: number, max: number): number {
      return Math.floor(this.nextFloat() * (max - min + 1)) + min;
    },
  };
}

describe('domain invariants (property-based tests)', () => {
  it('keeps Proficiency Bonus within [2, 6] and monotonically non-decreasing', () => {
    for (let level = 1; level < 20; level++) {
      const current = getProficiencyBonus(level);
      const next = getProficiencyBonus(level + 1);
      assert.ok(current >= 2 && current <= 6);
      assert.ok(next >= current, `PB decreased from lvl ${level} to ${level + 1}`);
    }
  });

  it('never returns -0 for getExhaustionD20Penalty and stays within [-12, 0]', () => {
    const rng = createSeededRng(101);
    for (let i = 0; i < TRIALS; i++) {
      const input = rng.nextInt(-10, 20);
      const penalty = getExhaustionD20Penalty(input);
      assert.ok(penalty <= 0 && penalty >= -12);
      assert.equal(Object.is(penalty, -0), false);
    }
  });

  it('conserves total HP pool under applyDamage and never goes negative', () => {
    const rng = createSeededRng(202);
    for (let i = 0; i < TRIALS; i++) {
      const maxHp = rng.nextInt(1, 200);
      const curHp = rng.nextInt(0, maxHp);
      const tempHp = rng.nextInt(0, 50);
      const dmg = rng.nextInt(0, 300);
      const hero = aCharacter().withHp(curHp, maxHp, tempHp).build();

      const after = applyDamage(hero, dmg);
      assert.ok(after.hp.current >= 0);
      assert.ok(after.hp.temp >= 0);
      const prevPool = curHp + tempHp;
      const nextPool = after.hp.current + after.hp.temp;
      assert.equal(prevPool - nextPool, Math.min(dmg, prevPool));
    }
  });

  it('caps applyHealing at max HP and never reduces current HP', () => {
    const rng = createSeededRng(303);
    for (let i = 0; i < TRIALS; i++) {
      const maxHp = rng.nextInt(1, 200);
      const curHp = rng.nextInt(0, maxHp);
      const heal = rng.nextInt(0, 250);
      const hero = aCharacter().withHp(curHp, maxHp).build();

      const after = applyHealing(hero, heal);
      assert.ok(after.hp.current >= curHp);
      assert.ok(after.hp.current <= maxHp);
    }
  });

  it('guarantees Speed = 0 whenever any Speed-0 condition is present', () => {
    const rng = createSeededRng(404);
    for (let i = 0; i < TRIALS; i++) {
      const baseSpeed = rng.nextInt(0, 120);
      const exhaustion = rng.nextInt(0, 6);
      const cond = SPEED_ZERO_CONDITIONS[rng.nextInt(0, SPEED_ZERO_CONDITIONS.length - 1)];
      const hero = aCharacter()
        .withSpeed(baseSpeed)
        .withExhaustion(exhaustion)
        .withConditions([cond])
        .build();

      assert.equal(getEffectiveSpeed(hero).speed, 0);
    }
  });

  it('makes applyLongRest idempotent once Exhaustion is 0', () => {
    const rng = createSeededRng(505);
    for (let i = 0; i < TRIALS; i++) {
      const hero = aCharacter()
        .withHp(rng.nextInt(0, 50), rng.nextInt(50, 100), rng.nextInt(0, 20))
        .withHitDice(8, rng.nextInt(0, 5), 5)
        .withExhaustion(0)
        .withDeathSaves(rng.nextInt(0, 3), rng.nextInt(0, 3))
        .build();

      const once = applyLongRest(hero);
      const twice = applyLongRest(once);
      assert.deepEqual(
        { ...twice, updatedAt: '' },
        { ...once, updatedAt: '' }
      );
    }
  });

  it('bounds NdM+B dice rolls within [N + B, N*M + B] and Hit Dice heals >= count', () => {
    const rng = createSeededRng(606);
    const dieSides = [4, 6, 8, 10, 12, 20];
    for (let i = 0; i < TRIALS; i++) {
      const count = rng.nextInt(1, 10);
      const sides = dieSides[rng.nextInt(0, dieSides.length - 1)];
      const bonus = rng.nextInt(-5, 10);
      const formula = `${count}d${sides}${bonus >= 0 ? `+${bonus}` : bonus}`;

      const result = rollExpression(formula, { deps: { rng } });
      assert.ok(result);
      assert.ok(result.total >= count + bonus && result.total <= count * sides + bonus);

      const hd = rollHitDiceRecovery(sides, count, rng.nextInt(-4, 5), { rng });
      assert.ok(hd.total >= count);
    }
  });

  it('rejects unsafe portrait URL schemes and escapes XML metacharacters on export', () => {
    assert.equal(isSafeImageUrl('/src/assets/images/portrait.jpg'), true);
    assert.equal(isSafeImageUrl('https://example.com/a.png'), true);
    assert.equal(isSafeImageUrl('http://example.com/a.png'), true);
    assert.equal(isSafeImageUrl('//evil.example/a.png'), false);
    assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
    assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
    assert.equal(isSafeImageUrl('data:image/jpeg;base64,/9j/4AAQ'), true);
    assert.equal(isSafeImageUrl(''), false);

    const malicious = aCharacter()
      .withName('<script>&"hero\'</script>')
      .build();
    const xml = exportFightClubXml(malicious);
    assert.ok(xml.includes('&lt;script&gt;&amp;&quot;hero&apos;&lt;/script&gt;'));
    assert.equal(xml.includes('<script>'), false);
  });
});
