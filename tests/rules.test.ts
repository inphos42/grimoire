import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDamage,
  applyHealing,
  applyLongRest,
  applyShortRest,
  gainHeroicInspiration,
  getAbilityMod,
  getArmorClass,
  getAttunedCount,
  getCarryingCapacity,
  getEffectiveSpeed,
  getExhaustionD20Penalty,
  getExhaustionSpeedPenalty,
  getHeroicInspirationCount,
  getHeroicInspirationMax,
  getPassiveScore,
  getProficiencyBonus,
  getSaveBonus,
  getSkillBonus,
  getSpellAttackBonus,
  getSpellSaveDC,
  getTotalGold,
  getTotalWeight,
  setHeroicInspirationCount,
  setHeroicInspirationMax,
  SPEED_ZERO_CONDITIONS,
  spendHeroicInspiration,
} from '../src/engine/rules';
import { aCharacter, anItem, aResource } from './helpers/builders';
import { createStubClock, createSequentialIdGenerator } from './helpers/doubles';

describe('D&D 2024 rules engine (Chicago-style state & invariant tests)', () => {
  it('scales proficiency bonus from +2 to +6 across levels 1–20', () => {
    // Assert
    assert.equal(getProficiencyBonus(1), 2);
    assert.equal(getProficiencyBonus(4), 2);
    assert.equal(getProficiencyBonus(5), 3);
    assert.equal(getProficiencyBonus(8), 3);
    assert.equal(getProficiencyBonus(9), 4);
    assert.equal(getProficiencyBonus(13), 5);
    assert.equal(getProficiencyBonus(17), 6);
    assert.equal(getProficiencyBonus(20), 6);
    assert.equal(getProficiencyBonus(0), 2);
    assert.equal(getProficiencyBonus(99), 6);
  });

  it('computes ability modifiers and clamps exhaustion penalties', () => {
    assert.equal(getAbilityMod(8), -1);
    assert.equal(getAbilityMod(10), 0);
    assert.equal(getAbilityMod(18), 4);
    assert.equal(Object.is(getExhaustionD20Penalty(0), 0), true);
    assert.equal(getExhaustionD20Penalty(3), -6);
    assert.equal(getExhaustionD20Penalty(9), -12);
    assert.equal(getExhaustionSpeedPenalty(2), 10);
    assert.equal(getExhaustionSpeedPenalty(6), 30);
  });

  it('sets speed to 0 for every Speed-0 condition and subtracts exhaustion otherwise', () => {
    // Arrange
    const base = aCharacter().withSpeed(30).withExhaustion(2).build();

    // Act & Assert
    assert.equal(getEffectiveSpeed(base).speed, 20);
    assert.equal(getEffectiveSpeed(base).exhaustionPenalty, 10);

    for (const cond of SPEED_ZERO_CONDITIONS) {
      const affected = aCharacter().withSpeed(30).withExhaustion(2).withConditions([cond]).build();
      const info = getEffectiveSpeed(affected);
      assert.equal(info.speed, 0, `${cond} should reduce speed to 0`);
      assert.deepEqual(info.zeroReasons, [cond]);
    }
  });

  it('calculates AC with DEX cap, bonus, and shield', () => {
    // Arrange
    const mediumArmor = aCharacter()
      .withAbilities({ dex: 18 })
      .withAc({ base: 14, addDex: true, dexCap: 2, bonus: 1, shield: 2 })
      .build();
    const heavyArmor = aCharacter()
      .withAbilities({ dex: 18 })
      .withAc({ base: 18, addDex: false, dexCap: 0, bonus: 0, shield: 0 })
      .build();

    // Act
    const ac = getArmorClass(mediumArmor);

    // Assert
    assert.equal(ac.dexPart, 2);
    assert.equal(ac.total, 19);
    assert.equal(getArmorClass(heavyArmor).total, 18);
  });

  it('computes saves, skills (none/proficient/expertise), passive scores, and spell DC/attack', () => {
    // Arrange
    const wizard = aCharacter()
      .withLevel(5) // PB +3
      .withAbilities({ str: 8, dex: 14, con: 14, int: 18, wis: 12, cha: 10 })
      .withSaves({ int: true, wis: true })
      .withSkill('arcana', 'expertise')
      .withSkill('history', 'proficient')
      .withSkill('perception', 'proficient')
      .withSpellcastingAbility('int')
      .build();

    // Assert
    assert.equal(getSaveBonus(wizard, 'int'), 7);
    assert.equal(getSaveBonus(wizard, 'str'), -1);
    assert.equal(getSkillBonus(wizard, 'arcana'), 10);
    assert.equal(getSkillBonus(wizard, 'history'), 7);
    assert.equal(getSkillBonus(wizard, 'acrobatics'), 2);
    assert.equal(getPassiveScore(wizard, 'perception'), 14);
    assert.equal(getSpellSaveDC(wizard), 15);
    assert.equal(getSpellAttackBonus(wizard), 7);
  });

  it('computes carrying capacity, weight, gold total, and attunement count', () => {
    // Arrange
    const items = [
      anItem({ id: '1', qty: 2, weight: 3.5, attuned: true, requiresAttunement: true }),
      anItem({ id: '2', qty: 1, weight: 1, attuned: false, requiresAttunement: true }),
    ];

    // Assert
    assert.equal(getCarryingCapacity(18), 270);
    assert.equal(getTotalGold({ cp: 50, sp: 5, ep: 2, gp: 10, pp: 1 }), 22);
    assert.equal(getTotalWeight(items), 8);
    assert.equal(getAttunedCount(items), 1);
  });

  it('absorbs damage with temp HP first and clears death saves when healed above 0', () => {
    // Arrange
    const clock = createStubClock('2026-12-24T15:00:00.000Z');
    const hero = aCharacter().withHp(20, 30, 6).withDeathSaves(1, 2).build();

    // Act
    const damaged = applyDamage(hero, 10, clock.clock);
    const unchanged = applyDamage(damaged, 0, clock.clock);
    const healed = applyHealing(damaged, 50, clock.clock);

    // Assert
    assert.equal(damaged.hp.temp, 0);
    assert.equal(damaged.hp.current, 16);
    assert.equal(damaged.updatedAt, '2026-12-24T15:00:00.000Z');
    assert.equal(unchanged, damaged);
    assert.equal(healed.hp.current, 30);
    assert.deepEqual(healed.deathSaves, { successes: 0, failures: 0 });
    assert.equal(clock.isoCalls, 2);
  });

  it('applies Short Rest: spends hit dice, heals, and restores Short resources & Pact Magic only', () => {
    // Arrange
    const clock = createStubClock('2026-12-24T16:00:00.000Z');
    const warlock = aCharacter()
      .withHp(15, 38, 4)
      .withHitDice(8, 5, 5)
      .withResources([
        aResource({ id: 'r1', name: 'Action Surge', current: 0, max: 1, recharge: 'Short' }),
        aResource({ id: 'r2', name: 'Arcane Recovery', current: 0, max: 1, recharge: 'Long' }),
      ])
      .withPactMagic(3, 0, 2)
      .build();

    // Act
    const rested = applyShortRest(warlock, 2, 12, clock.clock);

    // Assert
    assert.equal(rested.hp.current, 27);
    assert.equal(rested.hp.temp, 4);
    assert.equal(rested.hitDice.current, 3);
    assert.equal(rested.resources[0].current, 1);
    assert.equal(rested.resources[1].current, 0);
    assert.equal(rested.spellcasting.pactMagic.current, 2);
    assert.equal(rested.updatedAt, '2026-12-24T16:00:00.000Z');
  });

  it('applies 2024 Long Rest: restores HP, ALL Hit Dice, slots, resources, clears temp/death/conc, lowers exhaustion', () => {
    // Arrange
    const clock = createStubClock('2026-12-24T23:00:00.000Z');
    const hero = aCharacter()
      .withHp(5, 40, 10)
      .withHitDice(8, 1, 5)
      .withExhaustion(3)
      .withDeathSaves(2, 1)
      .withResources([
        aResource({ id: 's', name: 'Short', current: 0, max: 2, recharge: 'Short' }),
        aResource({ id: 'l', name: 'Long', current: 0, max: 1, recharge: 'Long' }),
        aResource({ id: 'd', name: 'Daily', current: 0, max: 1, recharge: 'Daily' }),
        aResource({ id: 'm', name: 'Manual', current: 0, max: 3, recharge: 'Manual' }),
      ])
      .withSlot(1, 0, 4)
      .withSlot(3, 1, 2)
      .withPactMagic(3, 0, 2)
      .withConcentrating('sp-hex')
      .build();

    // Act
    const rested = applyLongRest(hero, clock.clock);

    // Assert
    assert.equal(rested.hp.current, 40);
    assert.equal(rested.hp.temp, 0);
    assert.equal(rested.hitDice.current, 5);
    assert.equal(rested.exhaustion, 2);
    assert.deepEqual(rested.deathSaves, { successes: 0, failures: 0 });
    assert.equal(rested.spellcasting.slots[1].current, 4);
    assert.equal(rested.spellcasting.slots[3].current, 2);
    assert.equal(rested.spellcasting.pactMagic.current, 2);
    assert.equal(rested.spellcasting.concentratingSpellId, null);
    assert.equal(rested.resources[0].current, 2);
    assert.equal(rested.resources[1].current, 1);
    assert.equal(rested.resources[2].current, 1);
    assert.equal(rested.resources[3].current, 0);
    assert.equal(rested.updatedAt, '2026-12-24T23:00:00.000Z');
  });

  it('restores only shortRestRecovery uses on Short Rest when specified (2024 Second Wind)', () => {
    const clock = createStubClock('2026-12-24T17:00:00.000Z');
    const fighter = aCharacter()
      .withHp(25, 49, 0)
      .withResources([
        aResource({
          id: 'sw',
          name: 'Second Wind',
          current: 0,
          max: 3,
          recharge: 'Short',
          shortRestRecovery: 1,
        }),
        aResource({ id: 'as', name: 'Action Surge', current: 0, max: 1, recharge: 'Short' }),
      ])
      .build();

    const once = applyShortRest(fighter, 0, 0, clock.clock);
    assert.equal(once.resources[0].current, 1);
    assert.equal(once.resources[1].current, 1);

    const twice = applyShortRest(once, 0, 0, clock.clock);
    assert.equal(twice.resources[0].current, 2);

    const afterLong = applyLongRest(twice, clock.clock);
    assert.equal(afterLong.resources[0].current, 3);
  });

  it('refuses Long Rest when character is at 0 HP (2024 PHB requires at least 1 HP)', () => {
    const clock = createStubClock('2026-12-24T23:30:00.000Z');
    const dying = aCharacter()
      .withHp(0, 40, 0)
      .withDeathSaves(1, 2)
      .withExhaustion(2)
      .build();

    const after = applyLongRest(dying, clock.clock);
    assert.equal(after, dying);
    assert.equal(after.hp.current, 0);
    assert.deepEqual(after.deathSaves, { successes: 1, failures: 2 });
    assert.equal(after.exhaustion, 2);
  });

  it('uses injected clock and idGenerator when creating a character via builder', () => {
    // Arrange
    const clock = createStubClock('2026-01-01T00:00:00.000Z');
    const ids = createSequentialIdGenerator();

    // Act
    const char = aCharacter({ clock: clock.clock, idGenerator: ids.idGenerator })
      .withName('Test')
      .build();

    // Assert
    assert.equal(char.id, 'char-1');
    assert.equal(char.updatedAt, '2026-01-01T00:00:00.000Z');
    assert.deepEqual(ids.calls, ['char']);
  });

  it('supports per-character Heroic Inspiration stacks (1..3), clamps when lowering max, and falls back from legacy boolean', () => {
    const clock = createStubClock('2026-12-25T14:00:00.000Z');
    const legacy = {
      ...aCharacter().build(),
      heroicInspiration: true,
      heroicInspirationCount: undefined,
      heroicInspirationMax: undefined,
    };
    assert.equal(getHeroicInspirationMax(legacy), 1);
    assert.equal(getHeroicInspirationCount(legacy), 1);

    const houseRule = setHeroicInspirationMax(legacy, 3, clock.clock);
    assert.equal(getHeroicInspirationMax(houseRule), 3);
    assert.equal(getHeroicInspirationCount(houseRule), 1);

    const capped = gainHeroicInspiration(houseRule, 5, clock.clock);
    assert.equal(capped.heroicInspirationCount, 3);
    assert.equal(capped.heroicInspiration, true);

    const spent = spendHeroicInspiration(capped, clock.clock);
    assert.equal(spent.heroicInspirationCount, 2);
    assert.equal(spent.heroicInspiration, true);

    const lowered = setHeroicInspirationMax(capped, 2, clock.clock);
    assert.equal(lowered.heroicInspirationMax, 2);
    assert.equal(lowered.heroicInspirationCount, 2);

    const zeroed = setHeroicInspirationCount(lowered, 0, clock.clock);
    assert.equal(zeroed.heroicInspirationCount, 0);
    assert.equal(zeroed.heroicInspiration, false);
  });

  it('stacks +1 Heroic Inspiration on Long Rest for Humans up to max, and leaves non-Humans unchanged', () => {
    const clock = createStubClock('2026-12-25T23:00:00.000Z');
    const human = setHeroicInspirationCount(
      setHeroicInspirationMax({ ...aCharacter().withHp(20, 40).build(), species: 'Human' }, 3, clock.clock),
      1,
      clock.clock
    );
    const afterOne = applyLongRest(human, clock.clock);
    assert.equal(afterOne.heroicInspirationCount, 2);
    const afterTwo = applyLongRest(afterOne, clock.clock);
    assert.equal(afterTwo.heroicInspirationCount, 3);
    const afterThree = applyLongRest(afterTwo, clock.clock);
    assert.equal(afterThree.heroicInspirationCount, 3);

    const elf = setHeroicInspirationCount(
      setHeroicInspirationMax({ ...aCharacter().withHp(20, 40).build(), species: 'Elf (Wood Elf)' }, 3, clock.clock),
      0,
      clock.clock
    );
    const elfRested = applyLongRest(elf, clock.clock);
    assert.equal(elfRested.heroicInspirationCount, 0);
  });
});
