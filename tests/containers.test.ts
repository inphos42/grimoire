import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { InventoryContainer, InventoryItem } from '../src/types/dnd';
import {
  CONTAINER_PRESETS_2024,
  createContainerFromPreset,
} from '../src/data/containers';
import {
  deleteContainerSafe,
  getContainerCarriedWeight,
  getContainerContentsWeight,
  getTotalCarriedWeight,
  getTotalRawWeight,
  getValidParentContainers,
  sanitizeContainers,
} from '../src/engine/containers';
import { createEmptyCharacter } from '../src/engine/rules';
import { detectAndParseImport, exportCharacterCraftJson } from '../src/engine/importExport';

function makeItem(overrides: Partial<InventoryItem> & { id: string; name: string }): InventoryItem {
  return {
    category: 'Adventuring Gear',
    qty: 1,
    weight: 1,
    value: 1,
    equipped: false,
    requiresAttunement: false,
    attuned: false,
    containerId: null,
    ...overrides,
  };
}

describe('Inventory containers & nested bags rules', () => {
  it('computes carried and contents weights for normal nested bags (Pouch inside Backpack)', () => {
    const backpackPreset = CONTAINER_PRESETS_2024.find((p) => p.id === 'preset-backpack')!;
    const pouchPreset = CONTAINER_PRESETS_2024.find((p) => p.id === 'preset-pouch')!;

    const backpack: InventoryContainer = { ...createContainerFromPreset(backpackPreset), id: 'bp' };
    const pouch: InventoryContainer = { ...createContainerFromPreset(pouchPreset, 'bp'), id: 'pouch' };
    const containers = [backpack, pouch];

    const items: InventoryItem[] = [
      makeItem({ id: 'i1', name: 'Rope', weight: 10, containerId: 'bp' }),
      makeItem({ id: 'i2', name: 'Healer Kit', weight: 3, containerId: 'pouch' }),
      makeItem({ id: 'i3', name: 'Longsword', weight: 3, containerId: null }),
    ];

    // Pouch contents = 3 lb, carried = 1 (bag) + 3 = 4 lb
    assert.equal(getContainerContentsWeight('pouch', items, containers), 3);
    assert.equal(getContainerCarriedWeight('pouch', items, containers), 4);

    // Backpack contents = 10 (rope) + 1 (pouch bag) + 3 (kit) = 14 lb
    assert.equal(getContainerContentsWeight('bp', items, containers), 14);
    // Backpack carried = 5 (bag) + 14 = 19 lb
    assert.equal(getContainerCarriedWeight('bp', items, containers), 19);

    // Total carried = 3 (sword) + 19 (backpack) = 22 lb
    assert.equal(getTotalCarriedWeight(items, containers), 22);
    assert.equal(getTotalRawWeight(items, containers), 22);
  });

  it('tracks Bag of Holding interior capacity while excluding contents from carried weight', () => {
    const bohPreset = CONTAINER_PRESETS_2024.find((p) => p.id === 'preset-bag-of-holding')!;
    const boh: InventoryContainer = { ...createContainerFromPreset(bohPreset), id: 'boh' };
    const chestPreset = CONTAINER_PRESETS_2024.find((p) => p.id === 'preset-chest')!;
    const chest: InventoryContainer = { ...createContainerFromPreset(chestPreset), id: 'chest' };

    const items: InventoryItem[] = [
      makeItem({ id: 'anvil', name: 'Iron Anvil', qty: 1, weight: 200, containerId: 'boh' }),
      makeItem({ id: 'tent', name: 'Camp Tent', qty: 1, weight: 20, containerId: 'chest' }),
      makeItem({ id: 'dagger', name: 'Dagger', qty: 1, weight: 1, containerId: null }),
    ];

    // Bag of Holding tracks raw 200 lb contents, but contributes only 15 lb to carried weight
    assert.equal(getContainerContentsWeight('boh', items, [boh, chest]), 200);
    assert.equal(getContainerCarriedWeight('boh', items, [boh, chest]), 15);

    // Chest is stored: 0 lb carried
    assert.equal(getContainerCarriedWeight('chest', items, [boh, chest]), 0);

    assert.equal(getTotalCarriedWeight(items, [boh, chest]), 16);
    assert.equal(getTotalRawWeight(items, [boh, chest]), 15 + 25 + 200 + 20 + 1);

    // Placing the Bag of Holding inside the stored Chest excludes its 15 lb too
    const storedBoh: InventoryContainer = { ...boh, parentId: 'chest' };
    assert.equal(getTotalCarriedWeight(items, [storedBoh, chest]), 1);
  });

  it('prevents nesting cycles in valid parent selection and sanitizes corrupt cycles safely', () => {
    const a: InventoryContainer = { id: 'a', name: 'A', weight: 1, weightRule: 'normal', parentId: null };
    const b: InventoryContainer = { id: 'b', name: 'B', weight: 1, weightRule: 'normal', parentId: 'a' };
    const c: InventoryContainer = { id: 'c', name: 'C', weight: 1, weightRule: 'normal', parentId: 'b' };

    // Valid parents for A cannot include A, B, or C
    assert.deepEqual(getValidParentContainers([a, b, c], 'a'), []);
    // Valid parents for B can only be A
    assert.deepEqual(
      getValidParentContainers([a, b, c], 'b').map((x) => x.id),
      ['a']
    );

    // Corrupt cycle A -> C -> B -> A must sanitize without infinite recursion
    const cyclic: InventoryContainer[] = [{ ...a, parentId: 'c' }, b, c];
    const sanitized = sanitizeContainers(cyclic);
    assert.equal(getTotalCarriedWeight([], sanitized), 3);
  });

  it('promotes items and sub-bags safely when deleting a parent container', () => {
    const containers: InventoryContainer[] = [
      { id: 'bp', name: 'Backpack', weight: 5, weightRule: 'normal', parentId: null },
      { id: 'pouch', name: 'Pouch', weight: 1, weightRule: 'normal', parentId: 'bp' },
    ];
    const items: InventoryItem[] = [
      makeItem({ id: 'rope', name: 'Rope', weight: 10, containerId: 'bp' }),
      makeItem({ id: 'gems', name: 'Gems', weight: 0.5, containerId: 'pouch' }),
    ];

    const result = deleteContainerSafe(containers, items, 'bp');
    assert.equal(result.containers.length, 1);
    assert.equal(result.containers[0].id, 'pouch');
    assert.equal(result.containers[0].parentId, null);
    assert.equal(result.movedBagCount, 1);
    assert.equal(result.movedItemCount, 1);
    assert.equal(result.promotedToName, 'On Person');
    assert.equal(result.items.find((i) => i.id === 'rope')?.containerId, null);
    assert.equal(result.items.find((i) => i.id === 'gems')?.containerId, 'pouch');
  });

  it('round-trips nested containers and item containerId links through Character Craft JSON', () => {
    const char = createEmptyCharacter({
      name: 'Lyra',
      containers: [
        { id: 'orig-bp', name: 'Backpack', weight: 5, capacity: 30, weightRule: 'normal', parentId: null },
        { id: 'orig-pouch', name: 'Belt Pouch', weight: 1, capacity: 6, weightRule: 'normal', parentId: 'orig-bp' },
      ],
      inventory: [
        makeItem({ id: 'orig-it1', name: 'Chalk', weight: 0.1, containerId: 'orig-pouch' }),
      ],
    });

    const json = exportCharacterCraftJson(char);
    const preview = detectAndParseImport(json);
    assert.equal(preview.format, 'character-craft-character');
    assert.equal(preview.characters.length, 1);

    const imported = preview.characters[0];
    assert.equal(imported.containers?.length, 2);
    const bp = imported.containers!.find((c) => c.name === 'Backpack')!;
    const pouch = imported.containers!.find((c) => c.name === 'Belt Pouch')!;
    const chalk = imported.inventory.find((i) => i.name === 'Chalk')!;

    assert.equal(bp.parentId, null);
    assert.equal(pouch.parentId, bp.id);
    assert.equal(chalk.containerId, pouch.id);
  });
});
