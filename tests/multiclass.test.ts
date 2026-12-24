import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkMulticlassPrerequisites,
  computeHitDicePools,
  computeMulticlassPactMagic,
  computeMulticlassSpellSlots,
  createClassEntry,
  formatClassesSummary,
  formatHitDiceSummary,
  getEffectiveCasterLevel,
  getSpellAttackBonusForSpell,
  getSpellcastingAbilityForSpell,
  getSpellSaveDCForSpell,
  getWarlockPactMagic,
  normalizeCharacter,
  syncCharacterClasses,
} from '../src/engine/multiclass';
import { applyLongRest, applyShortRest } from '../src/engine/rules';
import {
  detectAndParseImport,
  exportCharacterCraftJson,
  exportFightClubXml,
} from '../src/engine/importExport';
import { aCharacter } from './helpers/builders';
import {
  createSequentialIdGenerator,
  createStubClock,
  createStubXmlParser,
} from './helpers/doubles';

describe('2024 PHB Multiclassing Rules', () => {
  it('rounds half-casters UP when computing effective caster level (2024 PHB rule)', () => {
    const paladin1 = [createClassEntry('Paladin', 1)];
    assert.strictEqual(getEffectiveCasterLevel(paladin1), 1);

    const paladin1Slots = computeMulticlassSpellSlots(paladin1);
    assert.strictEqual(paladin1Slots[1].max, 2);
    assert.strictEqual(paladin1Slots[2].max, 0);

    // Paladin 5 (ceil(5/2)=3) + Arcane Trickster 3 (floor(3/3)=1) => CL 4 => [4, 3]
    const mixed = [
      createClassEntry('Paladin', 5, 'Oath of Devotion'),
      createClassEntry('Rogue', 3, 'Arcane Trickster'),
    ];
    assert.strictEqual(getEffectiveCasterLevel(mixed), 4);
    const mixedSlots = computeMulticlassSpellSlots(mixed);
    assert.strictEqual(mixedSlots[1].max, 4);
    assert.strictEqual(mixedSlots[2].max, 3);
    assert.strictEqual(mixedSlots[3].max, 0);
  });

  it('combines full, half, and third casters and excludes Warlock from the slot table', () => {
    // Wizard 2 (2) + Ranger 3 (ceil(3/2)=2) + Fighter 6 Eldritch Knight (floor(6/3)=2) + Warlock 5 (pact only)
    const classes = [
      createClassEntry('Wizard', 2, 'Evoker'),
      createClassEntry('Ranger', 3, 'Hunter'),
      createClassEntry('Fighter', 6, 'Eldritch Knight'),
      createClassEntry('Warlock', 5, 'Fiend Patron'),
    ];
    assert.strictEqual(getEffectiveCasterLevel(classes), 6);

    const slots = computeMulticlassSpellSlots(classes);
    assert.strictEqual(slots[1].max, 4);
    assert.strictEqual(slots[2].max, 3);
    assert.strictEqual(slots[3].max, 3);
    assert.strictEqual(slots[4].max, 0);

    const pact = computeMulticlassPactMagic(classes);
    assert.deepStrictEqual(pact, { level: 3, current: 2, max: 2 });
  });

  it('computes Warlock Pact Magic progression across levels 1–20', () => {
    assert.deepStrictEqual(getWarlockPactMagic(0), { level: 1, max: 0 });
    assert.deepStrictEqual(getWarlockPactMagic(1), { level: 1, max: 1 });
    assert.deepStrictEqual(getWarlockPactMagic(2), { level: 1, max: 2 });
    assert.deepStrictEqual(getWarlockPactMagic(3), { level: 2, max: 2 });
    assert.deepStrictEqual(getWarlockPactMagic(5), { level: 3, max: 2 });
    assert.deepStrictEqual(getWarlockPactMagic(7), { level: 4, max: 2 });
    assert.deepStrictEqual(getWarlockPactMagic(9), { level: 5, max: 2 });
    assert.deepStrictEqual(getWarlockPactMagic(11), { level: 5, max: 3 });
    assert.deepStrictEqual(getWarlockPactMagic(17), { level: 5, max: 4 });
  });

  it('pools Hit Dice by die size descending and preserves expended counts safely', () => {
    const combinedSameDie = computeHitDicePools([
      createClassEntry('Fighter', 3),
      createClassEntry('Paladin', 2),
    ]);
    assert.deepStrictEqual(combinedSameDie, [{ die: 10, current: 5, max: 5 }]);

    const mixedDice = computeHitDicePools(
      [createClassEntry('Fighter', 3), createClassEntry('Rogue', 2)],
      [{ die: 10, current: 1, max: 2 }]
    );
    assert.deepStrictEqual(mixedDice, [
      { die: 10, current: 2, max: 3 },
      { die: 8, current: 2, max: 2 },
    ]);
    assert.strictEqual(formatHitDiceSummary(mixedDice), '2/3 d10 · 2/2 d8');
  });

  it('checks 2024 multiclass ability prerequisites only when multiclassed', () => {
    const fighterEntry = createClassEntry('Fighter', 5);
    const paladinEntry = createClassEntry('Paladin', 1);
    const monkEntry = createClassEntry('Monk', 1);

    const lowAll = { str: 8, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
    assert.deepStrictEqual(checkMulticlassPrerequisites([fighterEntry], lowAll), []);

    // Fighter allows STR 13 OR DEX 13
    const dexFighter = { str: 8, dex: 14, con: 12, int: 10, wis: 10, cha: 11 };
    assert.deepStrictEqual(checkMulticlassPrerequisites([fighterEntry, paladinEntry], dexFighter), [
      'Paladin: requires STR 13 & CHA 13 to multiclass.',
    ]);

    // Monk requires DEX 13 AND WIS 13
    assert.deepStrictEqual(checkMulticlassPrerequisites([fighterEntry, monkEntry], dexFighter), [
      'Monk: requires DEX 13 & WIS 13 to multiclass.',
    ]);

    // Duplicate class names emit only one warning per class
    assert.deepStrictEqual(
      checkMulticlassPrerequisites([fighterEntry, paladinEntry, createClassEntry('Paladin', 2)], dexFighter),
      ['Paladin: requires STR 13 & CHA 13 to multiclass.']
    );
  });

  it('rounds single-class Eldritch Knight and Arcane Trickster UP (level 3+) while multiclass rounds down', () => {
    assert.strictEqual(getEffectiveCasterLevel([createClassEntry('Fighter', 2, 'Eldritch Knight')]), 0);
    assert.strictEqual(getEffectiveCasterLevel([createClassEntry('Fighter', 3, 'Eldritch Knight')]), 1);
    assert.strictEqual(getEffectiveCasterLevel([createClassEntry('Fighter', 4, 'Eldritch Knight')]), 2);
    assert.strictEqual(getEffectiveCasterLevel([createClassEntry('Fighter', 7, 'Eldritch Knight')]), 3);
    assert.strictEqual(getEffectiveCasterLevel([createClassEntry('Rogue', 13, 'Arcane Trickster')]), 5);
    assert.strictEqual(getEffectiveCasterLevel([createClassEntry('Fighter', 19, 'Eldritch Knight')]), 7);

    const ek7Slots = computeMulticlassSpellSlots([createClassEntry('Fighter', 7, 'Eldritch Knight')]);
    assert.strictEqual(ek7Slots[1].max, 4);
    assert.strictEqual(ek7Slots[2].max, 2);

    // Multiclassed EK 4 rounds down: floor(4/3)=1 + Wizard 1 (1) = 2
    assert.strictEqual(
      getEffectiveCasterLevel([
        createClassEntry('Fighter', 4, 'Eldritch Knight'),
        createClassEntry('Wizard', 1),
      ]),
      2
    );
  });

  it('resolves per-class spellcasting ability, DC, and attack bonus via sourceClass', () => {
    const base = aCharacter()
      .withAbilities({ str: 10, dex: 12, con: 14, int: 18, wis: 12, cha: 14 })
      .build();
    const multi = syncCharacterClasses(base, [
      createClassEntry('Wizard', 3, 'Evoker'),
      createClassEntry('Warlock', 2, 'Fiend Patron'),
    ]);
    multi.spellcasting.ability = 'int';

    // Total level 5 => PB +3; INT 18 => +4; CHA 14 => +2
    assert.strictEqual(getSpellcastingAbilityForSpell(multi, { sourceClass: 'Wizard' }), 'int');
    assert.strictEqual(getSpellSaveDCForSpell(multi, { sourceClass: 'Wizard' }), 8 + 3 + 4);
    assert.strictEqual(getSpellAttackBonusForSpell(multi, { sourceClass: 'Wizard' }), 3 + 4);

    assert.strictEqual(getSpellcastingAbilityForSpell(multi, { sourceClass: 'Warlock' }), 'cha');
    assert.strictEqual(getSpellSaveDCForSpell(multi, { sourceClass: 'Warlock' }), 8 + 3 + 2);
    assert.strictEqual(getSpellAttackBonusForSpell(multi, { sourceClass: 'Warlock' }), 3 + 2);
  });

  it('spends mixed Hit Dice pools on Short Rest and restores ALL pools on Long Rest (2024)', () => {
    const clock = createStubClock('2026-12-24T18:00:00.000Z').clock;
    const hero = syncCharacterClasses(
      aCharacter().withHp(15, 40, 0).build(),
      [createClassEntry('Fighter', 3), createClassEntry('Rogue', 2)]
    );

    const afterShort = applyShortRest(hero, 3, 18, clock, { 10: 2, 8: 1 });
    assert.strictEqual(afterShort.hp.current, 33);
    assert.deepStrictEqual(afterShort.hitDicePools, [
      { die: 10, current: 1, max: 3 },
      { die: 8, current: 1, max: 2 },
    ]);

    const afterLong = applyLongRest(afterShort, clock);
    assert.strictEqual(afterLong.hp.current, 40);
    assert.deepStrictEqual(afterLong.hitDicePools, [
      { die: 10, current: 3, max: 3 },
      { die: 8, current: 2, max: 2 },
    ]);
  });

  it('normalizes legacy single-class stored characters cleanly', () => {
    const legacy = aCharacter().withClass('Cleric', 'Life Domain', 4).withHitDice(8, 2, 4).build();
    delete legacy.classes;
    delete legacy.hitDicePools;

    const normalized = normalizeCharacter(legacy);
    assert.strictEqual(normalized.classes?.length, 1);
    assert.strictEqual(formatClassesSummary(normalized.classes!), 'Cleric 4 (Life Domain)');
    assert.deepStrictEqual(normalized.hitDicePools, [{ die: 8, current: 2, max: 4 }]);
  });
});

describe('Multiclass Import & Export', () => {
  it('imports multi-<class> Fight Club 5e XML with auto-calculated 2024 slots and prerequisite warnings', () => {
    const clock = createStubClock('2026-12-24T10:00:00.000Z').clock;
    const { idGenerator } = createSequentialIdGenerator();
    const { xmlParser } = createStubXmlParser({
      tag: 'character',
      children: [
        { tag: 'name', text: 'Kaelen Veyr' },
        { tag: 'race', text: 'Human' },
        {
          tag: 'class',
          children: [
            { tag: 'name', text: 'Paladin' },
            { tag: 'subclass', text: 'Oath of Glory' },
            { tag: 'level', text: '3' },
            { tag: 'hd', text: '10' },
          ],
        },
        {
          tag: 'class',
          children: [
            { tag: 'name', text: 'Warlock' },
            { tag: 'subclass', text: 'Hexblade' },
            { tag: 'level', text: '2' },
            { tag: 'hd', text: '8' },
          ],
        },
        { tag: 'abilities', text: '16,10,14,10,10,11' },
        { tag: 'hpMax', text: '42' },
        { tag: 'hpCurrent', text: '42' },
        { tag: 'ac', text: '18' },
        { tag: 'speed', text: '30' },
        {
          tag: 'spell',
          children: [
            { tag: 'name', text: 'Eldritch Blast' },
            { tag: 'level', text: '0' },
            { tag: 'school', text: 'EV' },
            { tag: 'sourceClass', text: 'Warlock' },
          ],
        },
      ],
    });

    const preview = detectAndParseImport('<character></character>', {
      xmlParser,
      clock,
      idGenerator,
    });

    assert.strictEqual(preview.characters.length, 1);
    const char = preview.characters[0];
    assert.strictEqual(char.level, 5);
    assert.strictEqual(char.classes?.length, 2);
    assert.deepStrictEqual(char.hitDicePools, [
      { die: 10, current: 3, max: 3 },
      { die: 8, current: 2, max: 2 },
    ]);
    // Paladin 3 => ceil(3/2) = CL 2 => 3 level 1 slots; Warlock 2 => 2 level 1 Pact slots
    assert.strictEqual(char.spellcasting.slots[1].max, 3);
    assert.deepStrictEqual(char.spellcasting.pactMagic, { level: 1, current: 2, max: 2 });
    assert.strictEqual(char.spellcasting.spells[0].sourceClass, 'Warlock');
    // CHA is 11, so both Paladin and Warlock trigger prerequisite warnings
    assert.strictEqual(preview.warnings.length, 2);

    const xmlOut = exportFightClubXml(char);
    assert.match(xmlOut, /<name>Paladin<\/name>/);
    assert.match(xmlOut, /<name>Warlock<\/name>/);
    assert.match(xmlOut, /<sourceClass>Warlock<\/sourceClass>/);
  });

  it('round-trips multiclass characters cleanly through Character Craft 5.5e JSON', () => {
    const clock = createStubClock('2026-12-24T11:00:00.000Z').clock;
    const { idGenerator } = createSequentialIdGenerator();
    const original = syncCharacterClasses(
      aCharacter()
        .withName('Sera Thorne')
        .withAbilities({ str: 10, dex: 16, con: 14, int: 14, wis: 13, cha: 12 })
        .build(),
      [createClassEntry('Ranger', 3, 'Gloom Stalker'), createClassEntry('Wizard', 2, 'Diviner')],
      { autoApplySpellSlots: true }
    );
    original.spellcasting.spells.push({
      id: 'sp-1',
      name: 'Shield',
      level: 1,
      school: 'Abjuration',
      castingTime: 'Reaction',
      range: 'Self',
      components: 'V, S',
      duration: '1 round',
      concentration: false,
      ritual: false,
      prepared: true,
      description: '+5 AC until start of next turn.',
      sourceClass: 'Wizard',
    });

    const json = exportCharacterCraftJson(original, clock);
    const preview = detectAndParseImport(json, { clock, idGenerator });
    assert.strictEqual(preview.format, 'character-craft-character');
    assert.strictEqual(preview.warnings.length, 0);

    const imported = preview.characters[0];
    assert.strictEqual(imported.level, 5);
    assert.strictEqual(formatClassesSummary(imported.classes!), 'Ranger 3 (Gloom Stalker) / Wizard 2 (Diviner)');
    assert.deepStrictEqual(imported.hitDicePools, [
      { die: 10, current: 3, max: 3 },
      { die: 6, current: 2, max: 2 },
    ]);
    // Ranger 3 (ceil(3/2)=2) + Wizard 2 (2) => CL 4 => [4, 3]
    assert.strictEqual(imported.spellcasting.slots[1].max, 4);
    assert.strictEqual(imported.spellcasting.slots[2].max, 3);
    assert.strictEqual(imported.spellcasting.spells[0].sourceClass, 'Wizard');
  });
});
