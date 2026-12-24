import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDamage,
  applyHealing,
  applyLongRest,
  applyShortRest,
  createEmptyCharacter,
  getAbilityMod,
  getArmorClass,
  getAttunedCount,
  getCarryingCapacity,
  getEffectiveSpeed,
  getExhaustionD20Penalty,
  getExhaustionSpeedPenalty,
  getPassiveScore,
  getProficiencyBonus,
  getSaveBonus,
  getSkillBonus,
  getSpellAttackBonus,
  getSpellSaveDC,
  getTotalGold,
  getTotalWeight,
  SPEED_ZERO_CONDITIONS,
} from '../src/engine/rules';
import { createStubClock, createSequentialIdGenerator } from './helpers/doubles';

describe('D&D 2024 rules engine', () => {
  it('scales proficiency bonus from +2 to +6 across levels 1–20', () => {
    assert.equal(getProficiencyBonus(1), 2);
    assert.equal(getProficiencyBonus(4), 2);
    assert.equal(getProficiencyBonus(5), 3);
    assert.equal(getProficiencyBonus(8), 3);
    assert.equal(getProficiencyBonus(9), 4);
    assert.equal(getProficiencyBonus(13), 5);
    assert.equal(getProficiencyBonus(17), 6);
    assert.equal(getProficiencyBonus(20), 6);
    // Clamps out-of-range values
    assert.equal(getProficiencyBonus(0), 2);
    assert.equal(getProficiencyBonus(99), 6);
  });

  it('computes ability modifiers and clamps exhaustion penalties', () => {
    assert.equal(getAbilityMod(8), -1);
    assert.equal(getAbilityMod(10), 0);
    assert.equal(getAbilityMod(18), 4);
    assert.equal(getExhaustionD20Penalty(0), 0);
    assert.equal(getExhaustionD20Penalty(3), -6);
    assert.equal(getExhaustionD20Penalty(9), -12);
    assert.equal(getExhaustionSpeedPenalty(2), 10);
    assert.equal(getExhaustionSpeedPenalty(6), 30);
  });

  it('sets speed to 0 for every Speed-0 condition and subtracts exhaustion otherwise', () => {
    const base = createEmptyCharacter({ baseSpeed: 30, exhaustion: 2 });
    assert.equal(getEffectiveSpeed(base).speed, 20);
    assert.equal(getEffectiveSpeed(base).exhaustionPenalty, 10);

    for (const cond of SPEED_ZERO_CONDITIONS) {
      const affected = { ...base, conditions: [cond] };
      const info = getEffectiveSpeed(affected);
      assert.equal(info.speed, 0, `${cond} should reduce speed to 0`);
      assert.deepEqual(info.zeroReasons, [cond]);
    }
  });

  it('calculates AC with DEX cap, bonus, and shield', () => {
    const hero = createEmptyCharacter({
      abilities: { str: 10, dex: 18, con: 10, int: 10, wis: 10, cha: 10 }, // DEX +4
      ac: { base: 14, addDex: true, dexCap: 2, bonus: 1, shield: 2 },
    });
    const ac = getArmorClass(hero);
    assert.equal(ac.dexPart, 2);
    assert.equal(ac.total, 19);

    const heavy = {
      ...hero,
      ac: { base: 18, addDex: false, dexCap: 0, bonus: 0, shield: 0 },
    };
    assert.equal(getArmorClass(heavy).total, 18);
  });

  it('computes saves, skills (none/proficient/expertise), passive scores, and spell DC/attack', () => {
    const wizard = createEmptyCharacter({
      level: 5, // PB +3
      abilities: { str: 8, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
      saves: { str: false, dex: false, con: false, int: true, wis: true, cha: false },
      skills: {
        ...createEmptyCharacter().skills,
        arcana: 'expertise',
        history: 'proficient',
        perception: 'proficient',
      },
      spellcasting: {
        ...createEmptyCharacter().spellcasting,
        ability: 'int',
      },
    });

    assert.equal(getSaveBonus(wizard, 'int'), 7);
    assert.equal(getSaveBonus(wizard, 'str'), -1);
    assert.equal(getSkillBonus(wizard, 'arcana'), 10); // +4 INT + 2*3 PB
    assert.equal(getSkillBonus(wizard, 'history'), 7);
    assert.equal(getSkillBonus(wizard, 'acrobatics'), 2);
    assert.equal(getPassiveScore(wizard, 'perception'), 14);
    assert.equal(getSpellSaveDC(wizard), 15);
    assert.equal(getSpellAttackBonus(wizard), 7);
  });

  it('computes carrying capacity, weight, gold total, and attunement count', () => {
    assert.equal(getCarryingCapacity(18), 270);
    assert.equal(getTotalGold({ cp: 50, sp: 5, ep: 2, gp: 10, pp: 1 }), 22);
    const items = [
      { id: '1', name: 'A', category: 'Weapon' as const, qty: 2, weight: 3.5, value: 10, equipped: true, requiresAttunement: true, attuned: true },
      { id: '2', name: 'B', category: 'Magic Item' as const, qty: 1, weight: 1, value: 500, equipped: false, requiresAttunement: true, attuned: false },
    ];
    assert.equal(getTotalWeight(items), 8);
    assert.equal(getAttunedCount(items), 1);
  });

  it('applies damage through temp HP first and heals while clearing death saves', () => {
    const clock = createStubClock('2026-12-24T15:00:00.000Z');
    const hero = createEmptyCharacter({
      hp: { current: 20, max: 30, temp: 6 },
      deathSaves: { successes: 1, failures: 2 },
    });

    const damaged = applyDamage(hero, 10, clock.clock);
    assert.equal(damaged.hp.temp, 0);
    assert.equal(damaged.hp.current, 16);
    assert.equal(damaged.updatedAt, '2026-12-24T15:00:00.000Z');
    assert.equal(clock.isoCalls, 1);

    const zeroDmg = applyDamage(damaged, 0, clock.clock);
    assert.equal(zeroDmg, damaged); // no unnecessary mutation or clock read

    const healed = applyHealing(damaged, 50, clock.clock);
    assert.equal(healed.hp.current, 30);
    assert.deepEqual(healed.deathSaves, { successes: 0, failures: 0 });
    assert.equal(clock.isoCalls, 2);
  });

  it('applies Short Rest: spends hit dice, heals, restores Short resources & Pact Magic only', () => {
    const clock = createStubClock('2026-12-24T16:00:00.000Z');
    const warlock = createEmptyCharacter({
      hp: { current: 15, max: 38, temp: 4 },
      hitDice: { die: 8, current: 5, max: 5 },
      resources: [
        { id: 'r1', name: 'Action Surge', current: 0, max: 1, recharge: 'Short' },
        { id: 'r2', name: 'Arcane Recovery', current: 0, max: 1, recharge: 'Long' },
      ],
      spellcasting: {
        ...createEmptyCharacter().spellcasting,
        pactMagic: { level: 3, current: 0, max: 2 },
      },
    });

    const rested = applyShortRest(warlock, 2, 12, clock.clock);
    assert.equal(rested.hp.current, 27);
    assert.equal(rested.hp.temp, 4); // preserved on short rest
    assert.equal(rested.hitDice.current, 3);
    assert.equal(rested.resources[0].current, 1);
    assert.equal(rested.resources[1].current, 0);
    assert.equal(rested.spellcasting.pactMagic.current, 2);
    assert.equal(rested.updatedAt, '2026-12-24T16:00:00.000Z');
  });

  it('applies 2024 Long Rest: restores HP, ALL Hit Dice, slots, resources, clears temp/death/conc, lowers exhaustion', () => {
    const clock = createStubClock('2026-12-24T23:00:00.000Z');
    const hero = createEmptyCharacter({
      hp: { current: 5, max: 40, temp: 10 },
      hitDice: { die: 8, current: 1, max: 5 },
      exhaustion: 3,
      deathSaves: { successes: 2, failures: 1 },
      resources: [
        { id: 's', name: 'Short', current: 0, max: 2, recharge: 'Short' },
        { id: 'l', name: 'Long', current: 0, max: 1, recharge: 'Long' },
        { id: 'd', name: 'Daily', current: 0, max: 1, recharge: 'Daily' },
        { id: 'm', name: 'Manual', current: 0, max: 3, recharge: 'Manual' },
      ],
      spellcasting: {
        ...createEmptyCharacter().spellcasting,
        slots: {
          ...createEmptyCharacter().spellcasting.slots,
          1: { current: 0, max: 4 },
          3: { current: 1, max: 2 },
        },
        pactMagic: { level: 3, current: 0, max: 2 },
        concentratingSpellId: 'sp-hex',
      },
    });

    const rested = applyLongRest(hero, clock.clock);
    assert.equal(rested.hp.current, 40);
    assert.equal(rested.hp.temp, 0);
    assert.equal(rested.hitDice.current, 5); // 2024 PHB restores ALL Hit Dice
    assert.equal(rested.exhaustion, 2);
    assert.deepEqual(rested.deathSaves, { successes: 0, failures: 0 });
    assert.equal(rested.spellcasting.slots[1].current, 4);
    assert.equal(rested.spellcasting.slots[3].current, 2);
    assert.equal(rested.spellcasting.pactMagic.current, 2);
    assert.equal(rested.spellcasting.concentratingSpellId, null);
    assert.equal(rested.resources[0].current, 2);
    assert.equal(rested.resources[1].current, 1);
    assert.equal(rested.resources[2].current, 1);
    assert.equal(rested.resources[3].current, 0); // Manual stays untouched
    assert.equal(rested.updatedAt, '2026-12-24T23:00:00.000Z');
  });

  it('uses injected clock and idGenerator when creating a blank character', () => {
    const clock = createStubClock('2026-01-01T00:00:00.000Z');
    const ids = createSequentialIdGenerator();
    const char = createEmptyCharacter({ name: 'Test' }, { clock: clock.clock, idGenerator: ids.idGenerator });
    assert.equal(char.id, 'char-1');
    assert.equal(char.updatedAt, '2026-01-01T00:00:00.000Z');
    assert.deepEqual(ids.calls, ['char']);
  });
});
