import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CompendiumEntry } from '../src/types/dnd';
import { DEFAULT_COMPENDIUM } from '../src/data/compendium';
import {
  classifyCompendiumSource,
  filterCompendiumEntries,
  isSubclassEntry,
  mergeCompendiumWithSrd,
  parseCompendiumCr,
  SRD_SOURCE_LABEL,
} from '../src/data/srdCompendium';
import { collectMissingFeatures } from '../src/engine/featureDiff';
import { createEmptyCharacter } from '../src/engine/rules';

const srdEntries = JSON.parse(
  fs.readFileSync(path.resolve('src/data/srd2024.json'), 'utf8')
) as CompendiumEntry[];

describe('Built-in SRD 5.2 compendium', () => {
  it('bundles complete CC-BY-4.0 SRD 5.2 categories with unique IDs and structured payloads', () => {
    assert.ok(srdEntries.length >= 1600, `Expected 1600+ SRD entries, got ${srdEntries.length}`);

    const ids = new Set<string>();
    const counts: Record<string, number> = {};
    for (const entry of srdEntries) {
      assert.ok(entry.id.startsWith('srd-'), `Unexpected SRD id: ${entry.id}`);
      assert.ok(!ids.has(entry.id), `Duplicate SRD id: ${entry.id}`);
      ids.add(entry.id);
      assert.strictEqual(entry.source, SRD_SOURCE_LABEL);
      assert.ok(entry.name.trim().length > 0);
      counts[entry.category] = (counts[entry.category] ?? 0) + 1;
    }

    assert.ok(counts.Spells >= 300, `Expected 300+ SRD spells, got ${counts.Spells}`);
    assert.ok(counts.Monsters >= 300, `Expected 300+ SRD monsters, got ${counts.Monsters}`);
    assert.ok(counts.Items >= 900, `Expected 900+ SRD items, got ${counts.Items}`);
    assert.ok(counts.Feats >= 15, `Expected 15+ SRD feats, got ${counts.Feats}`);
    assert.ok(counts.Classes >= 12, `Expected 12+ SRD classes, got ${counts.Classes}`);
    assert.ok(counts.Species >= 9, `Expected 9+ SRD species, got ${counts.Species}`);
    assert.ok(counts.Backgrounds >= 4, `Expected 4+ SRD backgrounds, got ${counts.Backgrounds}`);

    // Spot-check structured payloads
    const fireball = srdEntries.find((e) => e.category === 'Spells' && e.name === 'Fireball');
    assert.ok(fireball?.spellData);
    assert.strictEqual(fireball.spellData.level, 3);
    assert.strictEqual(fireball.spellData.damageFormula, '8d6');

    const breastplate = srdEntries.find((e) => e.category === 'Items' && e.name === 'Breastplate');
    assert.ok(breastplate?.itemData);
    assert.strictEqual(breastplate.itemData.weight, 20);
    assert.strictEqual(breastplate.itemData.value, 400);

    const goblin = srdEntries.find((e) => e.category === 'Monsters' && e.name.startsWith('Goblin'));
    assert.ok(goblin?.companionData);
    assert.ok(goblin.companionData.actions.length > 0);
  });

  it('merges SRD without duplicating or overriding hand-crafted DEFAULT_COMPENDIUM entries', () => {
    const merged = mergeCompendiumWithSrd(DEFAULT_COMPENDIUM, srdEntries);
    assert.ok(merged.length > srdEntries.length);

    // Hand-crafted Healing Word and Owlbear keep their original IDs
    const healingWords = merged.filter((e) => e.category === 'Spells' && e.name === 'Healing Word');
    assert.strictEqual(healingWords.length, 1);
    assert.strictEqual(healingWords[0].id, 'comp-spell-healing-word');

    const owlbears = merged.filter((e) => e.category === 'Monsters' && e.name === 'Owlbear');
    assert.strictEqual(owlbears.length, 1);
    assert.strictEqual(owlbears[0].id, 'comp-mon-owlbear');

    // Find Missing Features surfaces SRD Feats not already on the character
    const fighter = createEmptyCharacter({ background: 'Soldier', features: [] });
    const diff = collectMissingFeatures(fighter, merged);
    assert.ok(
      diff.compendiumFeats.some((f) => f.feature.name === 'Grappler' || f.feature.name === 'Skilled'),
      'Expected SRD feats to appear in Find Missing Features'
    );
  });

  it('filters compendium entries by source, spell level, monster CR band, and base class vs subclass', () => {
    const merged = mergeCompendiumWithSrd(DEFAULT_COMPENDIUM, srdEntries);

    assert.equal(classifyCompendiumSource(DEFAULT_COMPENDIUM[0]), 'core2024');
    assert.equal(classifyCompendiumSource(srdEntries[0]), 'srd');
    assert.equal(
      classifyCompendiumSource({
        ...DEFAULT_COMPENDIUM[0],
        id: 'custom-1',
        source: 'Fight Club XML',
      }),
      'custom'
    );

    const srdSpellsL3 = filterCompendiumEntries(merged, {
      category: 'Spells',
      search: '',
      source: 'srd',
      spellLevel: 3,
    });
    assert.ok(srdSpellsL3.length > 0);
    assert.ok(srdSpellsL3.every((e) => e.spellData?.level === 3 && e.source === SRD_SOURCE_LABEL));
    assert.ok(srdSpellsL3.some((e) => e.name === 'Fireball'));

    const highCr = filterCompendiumEntries(merged, {
      category: 'Monsters',
      search: '',
      crBand: '11+',
    });
    assert.ok(highCr.length > 0);
    assert.ok(highCr.every((e) => (parseCompendiumCr(e) ?? 0) >= 11));

    const fractional = {
      ...srdEntries.find((e) => e.category === 'Monsters')!,
      subtitle: 'Small Beast · CR 1/4 · AC 12 · HP 10',
    };
    assert.equal(parseCompendiumCr(fractional), 0.25);

    const subclasses = filterCompendiumEntries(merged, {
      category: 'Classes',
      search: '',
      classKind: 'subclass',
    });
    const baseClasses = filterCompendiumEntries(merged, {
      category: 'Classes',
      search: '',
      classKind: 'base',
    });
    assert.equal(subclasses.length, 12);
    assert.ok(subclasses.every(isSubclassEntry));
    assert.ok(baseClasses.length >= 12);
    assert.ok(baseClasses.every((e) => !isSubclassEntry(e)));
  });
});
