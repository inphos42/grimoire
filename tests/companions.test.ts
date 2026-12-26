import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANION_PRESETS_2024,
  createCompanionFromPreset,
} from '../src/data/companions';
import { DEFAULT_COMPENDIUM } from '../src/data/compendium';
import {
  applyCompanionDamage,
  applyCompanionHealing,
  applyCompanionsLongRest,
  getCompanionSaveBonus,
  getCompanionSkillBonus,
  resolveCompanionStats,
} from '../src/engine/companions';
import { attachCompendiumEntry } from '../src/engine/characterService';
import { createClassEntry } from '../src/engine/multiclass';
import {
  detectAndParseImport,
  exportCharacterCraftJson,
} from '../src/engine/importExport';
import { aCharacter } from './helpers/builders';
import { createSequentialIdGenerator, createStubClock } from './helpers/doubles';

describe('Companions, Pets & Sidekicks Engine', () => {
  it('auto-scales 2024 Ranger Primal Companions from owner Ranger level, PB, and WIS', () => {
    const ranger = {
      ...aCharacter()
        .withClass('Ranger', 'Beast Master', 5)
        .withAbilities({ str: 12, dex: 16, con: 14, int: 10, wis: 16, cha: 10 })
        .build(),
      classes: [createClassEntry('Ranger', 5, 'Beast Master')],
    };
    const landPreset = COMPANION_PRESETS_2024.find((p) => p.id === 'preset-beast-land')!;
    const skyPreset = COMPANION_PRESETS_2024.find((p) => p.id === 'preset-beast-sky')!;

    const land = createCompanionFromPreset(landPreset, createSequentialIdGenerator().idGenerator);
    const resolvedLand = resolveCompanionStats(ranger, land);
    // PB +3, WIS +3, Ranger 5 => AC 16, HP 5 + 25 = 30, Hit +6, Dmg +5
    assert.equal(resolvedLand.ac, 16);
    assert.equal(resolvedLand.maxHp, 30);
    assert.equal(resolvedLand.proficiencyBonus, 3);
    assert.equal(resolvedLand.spellSaveDC, 14);
    assert.equal(resolvedLand.actions[0].toHit, 6);
    assert.equal(resolvedLand.actions[0].damageBonus, 5);

    const sky = createCompanionFromPreset(skyPreset, createSequentialIdGenerator().idGenerator);
    const resolvedSky = resolveCompanionStats(ranger, sky);
    // Sky: HP 4 + 20 = 24
    assert.equal(resolvedSky.ac, 16);
    assert.equal(resolvedSky.maxHp, 24);
  });

  it('computes companion save/skill bonuses and absorbs temp HP first on damage', () => {
    const preset = COMPANION_PRESETS_2024.find((p) => p.id === 'preset-sidekick-expert')!;
    const scout = createCompanionFromPreset(preset, createSequentialIdGenerator().idGenerator);
    // DEX 16 (+3), PB 2 => DEX save +5, Stealth expertise +7
    assert.equal(getCompanionSaveBonus(scout, 'dex', 2), 5);
    assert.equal(getCompanionSaveBonus(scout, 'str', 2), 0);
    assert.equal(getCompanionSkillBonus(scout, 'stealth', 2), 7);

    const withTemp = { ...scout, hp: { current: 10, max: 14, temp: 4 } };
    const damaged = applyCompanionDamage(withTemp, 6);
    assert.equal(damaged.hp.temp, 0);
    assert.equal(damaged.hp.current, 8);

    const healed = applyCompanionHealing(damaged, 20, 14);
    assert.equal(healed.hp.current, 14);
  });

  it('heals active autoHealOnLongRest companions to live max HP and skips dismissed/summons', () => {
    const pet = {
      ...createCompanionFromPreset(
        COMPANION_PRESETS_2024.find((p) => p.id === 'preset-mastiff')!
      ),
      hp: { current: 1, max: 5, temp: 2 },
    };
    const dismissedPet = {
      ...createCompanionFromPreset(
        COMPANION_PRESETS_2024.find((p) => p.id === 'preset-warhorse')!
      ),
      active: false,
      hp: { current: 5, max: 19, temp: 0 },
    };
    const familiar = {
      ...createCompanionFromPreset(
        COMPANION_PRESETS_2024.find((p) => p.id === 'preset-imp')!
      ),
      hp: { current: 8, max: 21, temp: 0 },
    };
    const owner = {
      ...aCharacter().build(),
      companions: [pet, dismissedPet, familiar],
    };

    const { companions, healedCount } = applyCompanionsLongRest(owner);
    assert.equal(healedCount, 1);
    assert.deepEqual(companions[0].hp, { current: 5, max: 5, temp: 0 });
    assert.equal(companions[1].hp.current, 5);
    assert.equal(companions[2].hp.current, 8);
  });

  it('attaches Monster companionData from Library compendium and round-trips through JSON', () => {
    const clock = createStubClock('2026-12-25T16:00:00.000Z');
    const ids = createSequentialIdGenerator();
    const owlbearEntry = DEFAULT_COMPENDIUM.find((e) => e.id === 'comp-mon-owlbear')!;
    const hero = aCharacter().build();

    const { character: updated, attachedTo } = attachCompendiumEntry(hero, owlbearEntry, {
      clock: clock.clock,
      idGenerator: ids.idGenerator,
    });
    assert.deepEqual(attachedTo, ['Companions']);
    assert.equal(updated.companions?.length, 1);
    assert.equal(updated.companions![0].name, 'Owlbear');
    assert.equal(updated.companions![0].hp.max, 59);

    const exported = exportCharacterCraftJson(updated, clock.clock);
    const parsed = detectAndParseImport(exported, {
      clock: clock.clock,
      idGenerator: ids.idGenerator,
    });
    assert.equal(parsed.characters[0].companions?.length, 1);
    assert.equal(parsed.characters[0].companions![0].name, 'Owlbear');
  });
});
