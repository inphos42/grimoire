import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectAndParseImport,
  exportCharacterCraftJson,
  exportFightClubXml,
  SAMPLE_CC_CHARACTER_JSON,
  SAMPLE_CC_COMPENDIUM_JSON,
} from '../src/engine/importExport';
import { createEmptyCharacter } from '../src/engine/rules';
import {
  createSequentialIdGenerator,
  createStubClock,
  createStubXmlParser,
} from './helpers/doubles';

describe('import/export service (London-style collaborator tests)', () => {
  it('reports errors cleanly for empty, unrecognized, and invalid JSON input', () => {
    assert.ok(detectAndParseImport('').error);
    assert.ok(detectAndParseImport('hello world').error);
    assert.ok(detectAndParseImport('{ broken json').error);
  });

  it('parses Character Craft 5.5e JSON sheet and homebrew compendium with warnings', () => {
    const ids = createSequentialIdGenerator();
    const clock = createStubClock('2026-12-24T19:00:00.000Z');

    const sheetPreview = detectAndParseImport(SAMPLE_CC_CHARACTER_JSON, {
      idGenerator: ids.idGenerator,
      clock: clock.clock,
    });
    assert.equal(sheetPreview.format, 'character-craft-character');
    assert.equal(sheetPreview.characters.length, 1);
    assert.equal(sheetPreview.characters[0].name, 'Bramwell Ironfoot');
    assert.equal(sheetPreview.characters[0].updatedAt, '2026-12-24T19:00:00.000Z');

    const missingHp = detectAndParseImport(JSON.stringify({ name: 'Bare Hero', level: 2 }));
    assert.ok(missingHp.warnings.some((w) => w.includes('No hp object')));

    const compPreview = detectAndParseImport(SAMPLE_CC_COMPENDIUM_JSON, {
      idGenerator: ids.idGenerator,
    });
    assert.equal(compPreview.format, 'character-craft-compendium');
    assert.equal(compPreview.compendiumEntries.length, 2);

    const badCat = detectAndParseImport(
      JSON.stringify({
        entries: [{ name: 'Mystery Orb', category: 'Relics', summary: 'Glowing' }],
      })
    );
    assert.equal(badCat.compendiumEntries[0].category, 'Items');
    assert.ok(badCat.warnings.some((w) => w.includes('Unknown category')));
  });

  it('delegates XML parsing to injected XmlParser port for Fight Club <character>', () => {
    const { xmlParser, received } = createStubXmlParser({
      tag: 'character',
      children: [
        { tag: 'name', text: 'Vespera Dawn' },
        { tag: 'race', text: 'Wood Elf' },
        { tag: 'abilities', text: '12,18,14,10,16,10' },
        {
          tag: 'class',
          children: [
            { tag: 'name', text: 'Ranger' },
            { tag: 'level', text: '4' },
          ],
        },
        { tag: 'ac', text: '16' },
        { tag: 'speed', text: '35' },
      ],
    });
    const ids = createSequentialIdGenerator();
    const clock = createStubClock('2026-12-24T20:00:00.000Z');

    const xmlInput = '<character><name>Vespera Dawn</name></character>';
    const preview = detectAndParseImport(xmlInput, {
      xmlParser,
      idGenerator: ids.idGenerator,
      clock: clock.clock,
    });

    assert.equal(received.length, 1);
    assert.equal(received[0], xmlInput);
    assert.equal(preview.format, 'fight-club-character');
    assert.equal(preview.characters[0].name, 'Vespera Dawn');
    assert.equal(preview.characters[0].level, 4);
    assert.equal(preview.characters[0].abilities.dex, 18);
    assert.ok(preview.warnings.some((w) => w.includes('Missing max HP')));
  });

  it('delegates XML parsing for Fight Club <compendium> and warns when empty', () => {
    const { xmlParser } = createStubXmlParser({
      tag: 'compendium',
      children: [],
    });
    const preview = detectAndParseImport('<compendium></compendium>', { xmlParser });
    assert.equal(preview.format, 'fight-club-compendium');
    assert.equal(preview.compendiumEntries.length, 0);
    assert.ok(preview.warnings.length > 0);
  });

  it('exports escaped Fight Club XML with computed AC and Character Craft JSON with injected clock', () => {
    const clock = createStubClock('2026-12-24T21:00:00.000Z');
    const hero = createEmptyCharacter({
      name: 'Kael & Co',
      abilities: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10 }, // DEX +3
      ac: { base: 12, addDex: true, dexCap: null, bonus: 1, shield: 2 }, // total 18
    });

    const xml = exportFightClubXml(hero);
    assert.ok(xml.includes('<name>Kael &amp; Co</name>'));
    assert.ok(xml.includes('<ac>18</ac>'));

    const json = JSON.parse(exportCharacterCraftJson(hero, clock.clock));
    assert.equal(json.format, 'character-craft-5.5e');
    assert.equal(json.exportedAt, '2026-12-24T21:00:00.000Z');
    assert.equal(json.name, 'Kael & Co');
  });
});
