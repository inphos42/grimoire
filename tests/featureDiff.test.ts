import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { CompendiumEntry } from '../src/types/dnd';
import { applyMissingFeatures, collectMissingFeatures } from '../src/engine/featureDiff';
import { createClassEntry } from '../src/engine/multiclass';
import { createEmptyCharacter } from '../src/engine/rules';
import { createSequentialIdGenerator, createStubClock } from './helpers/doubles';

describe('Find Missing Features diff engine', () => {
  it('detects missing 2024 class, species (including Rock Gnome fallback), and background features with resource previews', () => {
    const character = createEmptyCharacter({
      name: 'Lily Oda Timbers',
      species: 'Rock Gnome',
      background: 'Sage',
      className: 'Sorcerer',
      level: 2,
      classes: [createClassEntry('Sorcerer', 2)],
      features: [
        {
          id: 'existing-1',
          name: 'Spellcasting',
          source: 'Sorcerer 1',
          actionType: 'Passive',
          description: 'Already imported.',
        },
      ],
      resources: [],
    });

    const diff = collectMissingFeatures(character, []);
    const names = diff.forCharacter.map((c) => c.feature.name);

    assert.ok(!names.includes('Spellcasting'), 'Owned feature must not appear as missing');
    assert.ok(names.includes('Innate Sorcery'), 'Missing Sorcerer 1 feature must be detected');
    assert.ok(names.includes('Font of Magic'), 'Missing Sorcerer 2 feature must be detected');
    assert.ok(names.includes('Gnomish Cunning'), 'Base Gnome trait Gnomish Cunning must be detected via fallback');
    assert.ok(names.includes('Gnomish Lineage'), 'Base Gnome trait Gnomish Lineage must be detected via fallback');
    assert.ok(names.includes('Magic Initiate (Wizard)'), 'Sage origin feat must be detected');
    assert.ok(diff.alreadyHasCount >= 1);

    const fontOfMagic = diff.forCharacter.find((c) => c.feature.name === 'Font of Magic');
    assert.ok(fontOfMagic?.resourcePreview?.includes('Sorcery Points'));
    assert.ok(fontOfMagic?.resourceTemplate);
  });

  it('treats "Fighter Subclass: Champion" as satisfying the generic "Fighter Subclass" entry', () => {
    const character = createEmptyCharacter({
      className: 'Fighter',
      level: 3,
      classes: [createClassEntry('Fighter', 3, 'Champion')],
      features: [
        {
          id: 'f-sub',
          name: 'Fighter Subclass: Champion',
          source: 'Fighter 3',
          actionType: 'Passive',
          description: 'Improved Critical.',
        },
      ],
    });

    const diff = collectMissingFeatures(character, []);
    const names = diff.forCharacter.map((c) => c.feature.name);

    assert.ok(!names.some((n) => n.toLowerCase() === 'fighter subclass'));
  });

  it('separates compendium Feats/custom featureData from Classes/Species/Backgrounds and skips owned names', () => {
    const character = createEmptyCharacter({
      background: 'Soldier',
      features: [
        {
          id: 'f-alert',
          name: 'Alert',
          source: 'Origin Feat',
          actionType: 'Passive',
          description: 'Already has Alert.',
        },
      ],
    });

    const compendium: CompendiumEntry[] = [
      {
        id: 'comp-feat-alert',
        name: 'Alert',
        category: 'Feats',
        subtitle: 'Origin Feat',
        source: 'PHB 2024',
        summary: 'Add PB to Initiative.',
        featureData: {
          name: 'Alert',
          source: 'PHB 2024',
          actionType: 'Passive',
          description: 'Add PB to Initiative.',
        },
      },
      {
        id: 'comp-feat-lucky',
        name: 'Lucky',
        category: 'Feats',
        subtitle: 'Origin Feat',
        source: 'Fight Club XML',
        summary: 'Gain Luck Points.',
        featureData: {
          name: 'Lucky',
          source: 'Fight Club XML',
          actionType: 'Special',
          description: 'Spend a Luck Point for Advantage.',
        },
      },
      {
        id: 'comp-custom-boon',
        name: 'Starlight Trait',
        category: 'Monsters',
        subtitle: 'Custom Trait',
        source: 'Campaign Homebrew',
        summary: 'Emit dim light.',
        featureData: {
          name: 'Starlight Trait',
          source: 'Campaign Homebrew',
          actionType: 'Bonus',
          description: 'Emit 10 ft dim light as a Bonus Action.',
        },
      },
      {
        id: 'comp-species-dwarf',
        name: 'Dwarven Toughness',
        category: 'Species',
        subtitle: 'Dwarf Trait',
        source: 'PHB 2024',
        summary: '+1 HP per level.',
        featureData: {
          name: 'Dwarven Toughness',
          source: 'Dwarf',
          actionType: 'Passive',
          description: 'Your Hit Point maximum increases by 1 per level.',
        },
      },
    ];

    const diff = collectMissingFeatures(character, compendium);
    const featNames = diff.compendiumFeats.map((c) => c.feature.name);
    const otherNames = diff.otherCompendium.map((c) => c.feature.name);

    assert.deepStrictEqual(featNames, ['Lucky', 'Starlight Trait']);
    assert.deepStrictEqual(otherNames, ['Dwarven Toughness']);
  });

  it('applies selected missing features and trackers immutably without duplicating features or overwriting existing trackers', () => {
    const existingTracker = {
      id: 'res-existing',
      name: 'Second Wind',
      current: 1,
      max: 2,
      recharge: 'Short' as const,
      notes: 'Custom remaining charges',
    };
    const original = createEmptyCharacter({
      className: 'Fighter',
      level: 2,
      classes: [createClassEntry('Fighter', 2)],
      features: [],
      resources: [existingTracker],
    });

    const diff = collectMissingFeatures(original, []);
    const secondWind = diff.forCharacter.find((c) => c.feature.name === 'Second Wind');
    const actionSurge = diff.forCharacter.find((c) => c.feature.name === 'Action Surge');
    assert.ok(secondWind && actionSurge);

    const { idGenerator } = createSequentialIdGenerator();
    const { clock } = createStubClock('2026-12-31T18:00:00.000Z');

    const result = applyMissingFeatures(original, [secondWind, actionSurge, secondWind], {
      includeResources: true,
      idGenerator,
      clock,
    });

    // Original must stay untouched
    assert.strictEqual(original.features.length, 0);
    assert.strictEqual(original.resources.length, 1);

    assert.strictEqual(result.addedFeatures, 2);
    assert.strictEqual(result.addedResources, 1);
    assert.deepStrictEqual(
      result.character.features.map((f) => f.name),
      ['Second Wind', 'Action Surge']
    );
    assert.strictEqual(result.character.resources.length, 2);
    // Existing Second Wind tracker must remain untouched
    assert.deepStrictEqual(result.character.resources[0], existingTracker);
    assert.strictEqual(result.character.resources[1].name, 'Action Surge');
    assert.strictEqual(result.character.updatedAt, '2026-12-31T18:00:00.000Z');

    // Respecting includeResources: false skips adding trackers
    const noRes = applyMissingFeatures(original, [actionSurge], {
      includeResources: false,
      idGenerator,
      clock,
    });
    assert.strictEqual(noRes.addedFeatures, 1);
    assert.strictEqual(noRes.addedResources, 0);
    assert.strictEqual(noRes.character.resources.length, 1);
  });
});
