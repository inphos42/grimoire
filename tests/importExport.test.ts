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

  it('round-trips full Character Craft JSON state and clamps out-of-range values', () => {
    const clock = createStubClock('2026-12-24T22:00:00.000Z');
    const ids = createSequentialIdGenerator();
    const hero = createEmptyCharacter({
      name: 'Lyra Test',
      portraitUrl: '/src/assets/images/portrait_lyra_1798141194889.jpg',
      initiativeBonus: 2,
      heroicInspiration: true,
      heroicInspirationCount: 2,
      heroicInspirationMax: 3,
      exhaustion: 3,
      deathSaves: { successes: 2, failures: 1 },
      conditions: ['Prone', 'Concentrated' as never, 'Blinded'],
      saves: { str: false, dex: true, con: false, int: true, wis: true, cha: false },
      senses: 'Darkvision 60 ft',
      languages: 'Common, Elvish',
      proficiencies: 'Simple Weapons',
      attacks: [
        {
          id: 'atk-1',
          name: 'Staff',
          ability: 'str',
          proficient: true,
          magicBonus: 1,
          customToHit: 9,
          damageDice: '1d6',
          damageBonus: 5,
          damageType: 'Bludgeoning',
          range: '5 ft',
          properties: 'Versatile',
          mastery: 'Topple',
        },
      ],
      resources: [
        {
          id: 'res-1',
          name: 'Second Wind',
          current: 2,
          max: 3,
          recharge: 'Short',
          shortRestRecovery: 1,
        },
      ],
    });
    hero.skills.arcana = 'expertise';
    hero.skills.perception = 'proficient';
    hero.spellcasting.concentratingSpellId = 'sp-keep';
    hero.spellcasting.spells.push({
      id: 'sp-keep',
      name: 'Haste',
      level: 3,
      school: 'Transmutation',
      castingTime: 'Action',
      range: '30 ft',
      components: 'V, S, M',
      duration: 'Concentration, up to 1 minute',
      concentration: true,
      ritual: false,
      prepared: true,
      description: 'Speed doubled.',
    });

    const exported = exportCharacterCraftJson(hero, clock.clock);
    const parsed = detectAndParseImport(exported, { clock: clock.clock, idGenerator: ids.idGenerator });
    const imported = parsed.characters[0];

    assert.equal(imported.portraitUrl, hero.portraitUrl);
    assert.equal(imported.initiativeBonus, 2);
    assert.equal(imported.heroicInspiration, true);
    assert.equal(imported.heroicInspirationCount, 2);
    assert.equal(imported.heroicInspirationMax, 3);
    assert.equal(imported.exhaustion, 3);
    assert.deepEqual(imported.deathSaves, { successes: 2, failures: 1 });
    assert.deepEqual(imported.conditions, ['Prone', 'Blinded']);
    assert.deepEqual(imported.saves, hero.saves);
    assert.equal(imported.skills.arcana, 'expertise');
    assert.equal(imported.skills.perception, 'proficient');
    assert.equal(imported.senses, 'Darkvision 60 ft');
    assert.equal(imported.languages, 'Common, Elvish');
    assert.equal(imported.proficiencies, 'Simple Weapons');
    assert.equal(imported.attacks[0].customToHit, 9);
    assert.equal(imported.attacks[0].damageBonus, 5);
    assert.equal(imported.resources[0].shortRestRecovery, 1);
    assert.equal(imported.spellcasting.concentratingSpellId, 'sp-keep');

    // Verify out-of-bounds clamping on import
    const unclamped = JSON.stringify({
      name: 'Clamped',
      hp: { current: 999, max: 30, temp: -5 },
      exhaustion: 12,
      deathSaves: { successes: 9, failures: -2 },
      resources: [{ name: 'Charges', current: 20, max: 3, recharge: 'Long' }],
    });
    const clampedHero = detectAndParseImport(unclamped).characters[0];
    assert.equal(clampedHero.hp.current, 30);
    assert.equal(clampedHero.hp.temp, 0);
    assert.equal(clampedHero.exhaustion, 6);
    assert.deepEqual(clampedHero.deathSaves, { successes: 3, failures: 0 });
    assert.equal(clampedHero.resources[0].current, 3);
  });

  it('defaults a second Fight Club XML <class> missing <level> to 1 instead of inheriting top-level <level>', () => {
    const { xmlParser } = createStubXmlParser({
      tag: 'character',
      children: [
        { tag: 'name', text: 'Multi Hero' },
        { tag: 'level', text: '5' },
        { tag: 'class', children: [{ tag: 'name', text: 'Fighter' }, { tag: 'level', text: '4' }] },
        { tag: 'class', children: [{ tag: 'name', text: 'Rogue' }] },
      ],
    });
    const preview = detectAndParseImport('<character></character>', { xmlParser });
    const classes = preview.characters[0].classes!;
    assert.equal(classes[0].level, 4);
    assert.equal(classes[1].level, 1);
    assert.equal(preview.characters[0].level, 5);
  });
});
