import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKGROUND_CATALOG_2024,
  buildCompendiumEntriesFromCatalog,
  CLASS_CATALOG_2024,
  SPECIES_CATALOG_2024,
} from '../src/data/catalog2024';
import { DEFAULT_COMPENDIUM } from '../src/data/compendium';
import {
  applyBackgroundBoosts,
  applyLevelUpPlan,
  buildCharacterResourcesFromTemplates,
  buildLevelUpPlan,
  collectCreationFeatures,
  computeCreationSkillAllowances,
  computeEffectiveSpeciesSenses,
  computeEffectiveSpeciesSpeed,
  computeStartingHp,
  featureKey,
  getAverageHitDieGain,
  getPointBuyRemaining,
  getPointBuyTotal,
  getPrimaryClassSaves,
  hasLevelIncrease,
  POINT_BUY_BUDGET,
  rollAbilityScoreArray,
  STANDARD_ARRAY,
} from '../src/engine/creation';
import { createClassEntry } from '../src/engine/multiclass';
import type { RandomSource } from '../src/engine/ports';
import { aCharacter } from './helpers/builders';

describe('D&D 2024 Catalog SSOT', () => {
  it('contains all 12 core classes, 10 species, and 16 backgrounds', () => {
    assert.strictEqual(CLASS_CATALOG_2024.length, 12);
    assert.strictEqual(SPECIES_CATALOG_2024.length, 10);
    assert.strictEqual(BACKGROUND_CATALOG_2024.length, 16);

    const names = CLASS_CATALOG_2024.map((c) => c.name);
    for (const expected of [
      'Barbarian',
      'Bard',
      'Cleric',
      'Druid',
      'Fighter',
      'Monk',
      'Paladin',
      'Ranger',
      'Rogue',
      'Sorcerer',
      'Warlock',
      'Wizard',
    ]) {
      assert.ok(names.includes(expected), `Missing class ${expected}`);
    }
  });

  it('preserves existing compendium IDs and exports all catalog entries into DEFAULT_COMPENDIUM', () => {
    const derived = buildCompendiumEntriesFromCatalog();
    assert.strictEqual(derived.length, 12 + 10 + 16);

    const ids = new Set(DEFAULT_COMPENDIUM.map((e) => e.id));
    for (const legacyId of [
      'comp-class-fighter',
      'comp-class-wizard',
      'comp-class-warlock',
      'comp-species-human',
      'comp-species-elf',
      'comp-species-tiefling',
      'comp-bg-soldier',
      'comp-bg-sage',
      'comp-bg-charlatan',
    ]) {
      assert.ok(ids.has(legacyId), `Missing preserved ID ${legacyId}`);
    }
  });
});

describe('Ability Score Generation & Species Helpers', () => {
  it('computes Standard Array and Point Buy budgets accurately', () => {
    assert.deepStrictEqual([...STANDARD_ARRAY], [15, 14, 13, 12, 10, 8]);
    assert.strictEqual(POINT_BUY_BUDGET, 27);

    // Standard Array costs 9 + 7 + 5 + 4 + 2 + 0 = 27
    const std = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
    assert.strictEqual(getPointBuyTotal(std), 27);
    assert.strictEqual(getPointBuyRemaining(std), 0);

    // Over budget (two 15s + two 14s)
    const tooHigh = { str: 15, dex: 15, con: 14, int: 14, wis: 8, cha: 8 };
    assert.ok(getPointBuyRemaining(tooHigh) < 0);
  });

  it('applies background boosts and clamps scores at 20', () => {
    const base = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 19 };
    const boosted = applyBackgroundBoosts(base, { str: 2, cha: 2 });
    assert.strictEqual(boosted.str, 17);
    assert.strictEqual(boosted.cha, 20);
  });

  it('rolls 6 ability scores using 4d6kh3 with injected RNG', () => {
    const seq = [1, 4, 5, 6]; // drops 1 => 15 every time
    let i = 0;
    const stubRng: RandomSource = {
      nextInt: () => seq[i++ % seq.length],
    };
    const results = rollAbilityScoreArray({ rng: stubRng });
    assert.strictEqual(results.length, 6);
    for (const r of results) {
      assert.strictEqual(r.rolls.length, 4);
      assert.strictEqual(r.keptIndices.length, 3);
      assert.strictEqual(r.total, 15);
    }
  });

  it('applies lineage overrides for Wood Elf speed and Drow darkvision', () => {
    assert.strictEqual(computeEffectiveSpeciesSpeed('Elf', 'Wood Elf'), 35);
    assert.strictEqual(computeEffectiveSpeciesSpeed('Elf', 'High Elf'), 30);
    assert.strictEqual(computeEffectiveSpeciesSpeed('Goliath'), 35);
    assert.strictEqual(computeEffectiveSpeciesSenses('Elf', 'Drow'), 'Darkvision 120 ft');
  });

  it('computes starting HP with average rules, Dwarf (+1/lvl), and Tough (+2/lvl)', () => {
    assert.strictEqual(getAverageHitDieGain(6), 4);
    assert.strictEqual(getAverageHitDieGain(8), 5);
    assert.strictEqual(getAverageHitDieGain(10), 6);
    assert.strictEqual(getAverageHitDieGain(12), 7);

    // Fighter L3, CON +2: L1 (12) + L2 (8) + L3 (8) = 28
    const fighter3 = [createClassEntry('Fighter', 3)];
    assert.strictEqual(computeStartingHp(fighter3, 2, 'Human', 'Alert', 'average'), 28);
    // Dwarf + Tough => +3/lvl => +9
    assert.strictEqual(computeStartingHp(fighter3, 2, 'Dwarf', 'Tough', 'average'), 37);
  });

  it('grants saving throw proficiencies ONLY from the primary class', () => {
    const fighterSaves = getPrimaryClassSaves('Fighter');
    assert.strictEqual(fighterSaves.str, true);
    assert.strictEqual(fighterSaves.con, true);
    assert.strictEqual(fighterSaves.wis, false);
    assert.strictEqual(fighterSaves.cha, false);
  });

  it('computes skill allowances including multiclass grants and Human Skillful', () => {
    const allowances = computeCreationSkillAllowances(
      [createClassEntry('Fighter', 3), createClassEntry('Rogue', 1)],
      'Human'
    );
    const total = allowances.reduce((sum, a) => sum + a.count, 0);
    // Fighter (2) + Rogue multiclass (1) + Human Skillful (1) = 4
    assert.strictEqual(total, 4);
  });
});

describe('Level-Up & Creation Feature Engine', () => {
  it('collects level-gated species traits and scales Bardic Inspiration by CHA mod', () => {
    const classes = [createClassEntry('Bard', 5)];
    const candidates = collectCreationFeatures({
      classes,
      speciesName: 'Aasimar',
      backgroundName: 'Entertainer',
    });
    const names = candidates.map((c) => c.feature.name);
    assert.ok(names.includes('Celestial Revelation')); // unlocks L3
    assert.ok(names.includes('Font of Inspiration')); // Bard L5

    const selected = new Set(candidates.map((c) => c.key));
    const resources = buildCharacterResourcesFromTemplates(
      candidates,
      selected,
      5,
      { str: 8, dex: 14, con: 12, int: 10, wis: 12, cha: 18 }
    );
    const bi = resources.find((r) => r.name === 'Bardic Inspiration');
    assert.ok(bi);
    assert.strictEqual(bi.max, 4); // CHA 18 => +4
  });

  it('detects level-up delta, skips duplicate features, scales Second Wind without duplicating, and unlocks Dragonborn L5 trait', () => {
    const dragonborn = {
      ...aCharacter()
        .withName('Ignis')
        .withClass('Fighter', 'Champion', 4)
        .withHp(36, 36)
        .withAbilities({ str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 })
        .build(),
      species: 'Dragonborn (Red)',
      classes: [createClassEntry('Fighter', 4, 'Champion')],
      features: [
        {
          id: 'f1',
          name: 'Extra Attack', // intentionally pre-existing to test dedupe
          source: 'Custom',
          actionType: 'Passive' as const,
          description: 'Already added.',
        },
      ],
      resources: [
        {
          id: 'r1',
          name: 'Second Wind',
          current: 1,
          max: 3, // Fighter 4 max is 3; Fighter 5 stays 3; Fighter 10 becomes 4
          recharge: 'Short' as const,
          shortRestRecovery: 1,
        },
      ],
    };

    // Jump Fighter 4 -> 10 to test Second Wind scaling (3 -> 4) & L5 Draconic Flight
    const nextClasses = [createClassEntry('Fighter', 10, 'Champion')];
    assert.strictEqual(hasLevelIncrease(dragonborn.classes, nextClasses), true);

    const plan = buildLevelUpPlan(dragonborn, nextClasses);
    assert.strictEqual(plan.nextTotalLevel, 10);
    assert.ok(plan.skippedDuplicateFeatures.includes('Extra Attack'));
    assert.ok(plan.fixedFeaturesToAdd.some((f) => f.name === 'Draconic Flight'));
    assert.ok(plan.fixedFeaturesToAdd.some((f) => f.name === 'Indomitable'));

    const swUpdate = plan.resourcesToSync.find((r) => r.name === 'Second Wind');
    assert.ok(swUpdate);
    assert.strictEqual(swUpdate.existingId, 'r1');
    assert.strictEqual(swUpdate.previousMax, 3);
    assert.strictEqual(swUpdate.max, 4);

    const updated = applyLevelUpPlan(dragonborn, nextClasses, plan, {
      hpGain: plan.averageHpGain,
      selectedFeatureKeys: new Set(plan.fixedFeaturesToAdd.map((f) => featureKey(f.source, f.name))),
      applyResources: true,
      pickedSkills: [],
      subclassByClass: {},
      autoApplySpellSlots: false,
      applyProficiencies: true,
    });

    assert.strictEqual(updated.level, 10);
    assert.strictEqual(updated.hp.max, 36 + plan.averageHpGain);
    assert.strictEqual(
      updated.resources.filter((r) => r.name === 'Second Wind').length,
      1,
      'Must update existing Second Wind rather than duplicating'
    );
    const updatedSw = updated.resources.find((r) => r.name === 'Second Wind')!;
    assert.strictEqual(updatedSw.max, 4);
    assert.strictEqual(updatedSw.current, 2); // regained the +1 delta from max increase
    assert.ok(updated.features.some((f) => f.name === 'Draconic Flight'));
    assert.strictEqual(
      updated.features.filter((f) => f.name === 'Extra Attack').length,
      1
    );
  });

  it('adds multiclass skill prompt and proficiency grant when multiclassing into Rogue', () => {
    const fighter = {
      ...aCharacter()
        .withClass('Fighter', 'Battle Master', 3)
        .withAbilities({ str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 })
        .build(),
      classes: [createClassEntry('Fighter', 3, 'Battle Master')],
      proficiencies: 'All armor & Shields',
    };
    const nextClasses = [
      createClassEntry('Fighter', 3, 'Battle Master'),
      createClassEntry('Rogue', 1),
    ];

    const plan = buildLevelUpPlan(fighter, nextClasses);
    assert.strictEqual(plan.prerequisiteWarnings.length, 0);
    assert.ok(plan.proficiencyGrants.some((g) => g.includes('Thieves’ Tools')));
    assert.ok(plan.choicePrompts.some((p) => p.kind === 'skill' && p.className === 'Rogue'));

    const updated = applyLevelUpPlan(fighter, nextClasses, plan, {
      hpGain: plan.averageHpGain,
      selectedFeatureKeys: new Set(plan.fixedFeaturesToAdd.map((f) => featureKey(f.source, f.name))),
      applyResources: true,
      pickedSkills: ['stealth'],
      subclassByClass: {},
      autoApplySpellSlots: false,
      applyProficiencies: true,
    });

    assert.strictEqual(updated.skills.stealth, 'proficient');
    assert.ok(updated.proficiencies.includes('Thieves’ Tools'));
  });
});
