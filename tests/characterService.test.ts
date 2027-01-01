import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyImportPreview,
  attachCompendiumEntry,
  buildRerollFormula,
  deleteCharacterFromRoster,
  duplicateCharacter,
} from '../src/engine/characterService';
import { createEmptyCharacter } from '../src/engine/rules';
import type { CompendiumEntry, ImportPreview } from '../src/types/dnd';
import {
  createSequentialIdGenerator,
  createStubClock,
} from './helpers/doubles';

describe('characterService orchestration', () => {
  it('attaches compound compendium entry payloads with injected IDs and clock', () => {
    const clock = createStubClock('2026-12-24T18:00:00.000Z');
    const ids = createSequentialIdGenerator();
    const hero = createEmptyCharacter({ id: 'h1', name: 'Aldric' });
    const halberd: CompendiumEntry = {
      id: 'comp-halberd',
      name: 'Halberd',
      category: 'Items',
      subtitle: 'Weapon',
      summary: 'Reach polearm',
      source: 'PHB 2024',
      itemData: {
        name: 'Halberd',
        category: 'Weapon',
        qty: 1,
        weight: 6,
        value: 20,
        equipped: false,
        requiresAttunement: false,
        attuned: false,
      },
      attackData: {
        name: 'Halberd',
        ability: 'str',
        proficient: true,
        magicBonus: 0,
        damageDice: '1d10',
        damageType: 'Slashing',
        range: '10 ft',
        properties: 'Heavy, Reach',
        mastery: 'Cleave',
      },
    };

    const { character: next, attachedTo } = attachCompendiumEntry(hero, halberd, {
      clock: clock.clock,
      idGenerator: ids.idGenerator,
    });

    assert.deepEqual(attachedTo, ['Gear', 'Combat']);
    assert.equal(next.inventory[0].id, 'inv-1');
    assert.equal(next.attacks[0].id, 'atk-2');
    assert.equal(next.updatedAt, '2026-12-24T18:00:00.000Z');
    assert.equal(hero.inventory.length, 0); // immutable update
  });

  it('deep-clones character when duplicating so mutations do not leak', () => {
    const clock = createStubClock('2026-12-24T18:30:00.000Z');
    const ids = createSequentialIdGenerator();
    const source = createEmptyCharacter({ id: 'orig', name: 'Lyra' });
    const copy = duplicateCharacter(source, { clock: clock.clock, idGenerator: ids.idGenerator });

    copy.abilities.int = 20;
    assert.equal(copy.id, 'char-1');
    assert.equal(copy.name, 'Lyra (Copy)');
    assert.equal(copy.updatedAt, '2026-12-24T18:30:00.000Z');
    assert.equal(source.abilities.int, 10);
  });

  it('deletes the last character cleanly and reassigns activeId when deleting the active one', () => {
    const a = createEmptyCharacter({ id: 'a' });
    const b = createEmptyCharacter({ id: 'b' });

    const emptied = deleteCharacterFromRoster([a], 'a', 'a');
    assert.equal(emptied.deleted, true);
    assert.equal(emptied.characters.length, 0);
    assert.equal(emptied.activeId, '');

    const removed = deleteCharacterFromRoster([a, b], 'a', 'a');
    assert.equal(removed.deleted, true);
    assert.equal(removed.activeId, 'b');
    assert.equal(removed.characters.length, 1);
  });

  it('merges imported characters and compendium entries cleanly', () => {
    const existingChar = createEmptyCharacter({ id: 'e1' });
    const importedChar = createEmptyCharacter({ id: 'i1', name: 'Vespera' });
    const preview: ImportPreview = {
      format: 'character-craft-character',
      formatLabel: 'Test',
      characters: [importedChar],
      compendiumEntries: [
        { id: 'c1', name: 'New Spell', category: 'Spells', subtitle: 'L1', summary: 'Zap', source: 'Test' },
      ],
      warnings: [],
    };

    const result = applyImportPreview([existingChar], [], 'e1', preview);
    assert.equal(result.switchToSheet, true);
    assert.equal(result.activeId, 'i1');
    assert.equal(result.characters.length, 2);
    assert.equal(result.compendium.length, 1);
  });

  it('strips trailing exhaustion penalty when building a reroll formula', () => {
    assert.equal(buildRerollFormula({ formula: '1d20+5-2', exhaustionPenalty: -2 }), '1d20+5');
    assert.equal(buildRerollFormula({ formula: '1d20+5', exhaustionPenalty: 0 }), '1d20+5');
  });
});
