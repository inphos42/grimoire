import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createStorageService,
  MAX_ROLL_HISTORY,
} from '../src/engine/storage';
import { createEmptyCharacter } from '../src/engine/rules';
import type { DiceRollResult } from '../src/types/dnd';
import {
  createInMemoryKvStore,
  createMockPersistenceDriver,
} from './helpers/doubles';

describe('storage service (London-style port/adapter tests)', () => {
  it('persists and loads characters via primary PersistenceDriver without touching KV fallback', async () => {
    const mockDriver = createMockPersistenceDriver();
    const mockKv = createInMemoryKvStore();
    const storage = createStorageService(mockDriver.driver, mockKv.kv);
    const hero = createEmptyCharacter({ id: 'c1', name: 'Aldric' });

    await storage.saveCharacters([hero]);
    const loaded = await storage.loadCharacters();

    assert.equal(mockDriver.writeCalls.length, 1);
    assert.equal(mockDriver.writeCalls[0].store, 'characters');
    assert.equal(mockDriver.readCalls[0], 'characters');
    assert.equal(mockKv.setCalls.length, 0);
    assert.equal(loaded?.[0].name, 'Aldric');
  });

  it('falls back to KeyValueStore when PersistenceDriver throws', async () => {
    const mockDriver = createMockPersistenceDriver({ shouldThrow: true });
    const mockKv = createInMemoryKvStore();
    const storage = createStorageService(mockDriver.driver, mockKv.kv);
    const hero = createEmptyCharacter({ id: 'c2', name: 'Lyra' });

    await storage.saveCharacters([hero]);
    const loaded = await storage.loadCharacters();

    assert.equal(mockKv.setCalls.length, 1);
    assert.equal(loaded?.[0].name, 'Lyra');
  });

  it('trims saved roll history to MAX_ROLL_HISTORY', async () => {
    const mockDriver = createMockPersistenceDriver();
    const mockKv = createInMemoryKvStore();
    const storage = createStorageService(mockDriver.driver, mockKv.kv);

    const manyRolls: DiceRollResult[] = Array.from({ length: MAX_ROLL_HISTORY + 15 }, (_, i) => ({
      id: `r-${i}`,
      timestamp: '12:00',
      label: `Roll ${i}`,
      formula: '1d20',
      mode: 'normal',
      total: 10,
      terms: [],
      flatBonus: 0,
      exhaustionPenalty: 0,
      isCrit: false,
      isFumble: false,
      breakdown: '[10]',
    }));

    await storage.saveRollHistory(manyRolls);
    const loaded = await storage.loadRollHistory();

    assert.equal(loaded.length, MAX_ROLL_HISTORY);
    assert.equal(loaded[0].id, 'r-0');
  });

  it('defaults theme to dark and tolerates throwing KV store', () => {
    const mockKv = createInMemoryKvStore({ shouldThrow: true });
    const storage = createStorageService(null, mockKv.kv);

    assert.equal(storage.getSavedTheme(), 'dark');
    assert.equal(storage.getSavedActiveId(), null);
    assert.doesNotThrow(() => storage.setSavedTheme('light'));
    assert.doesNotThrow(() => storage.setSavedActiveId('abc'));
    assert.equal(storage.getRosterCleared(), false);
    assert.doesNotThrow(() => storage.setRosterCleared(true));
  });

  it('persists rosterCleared flag so an emptied roster stays empty across reloads', () => {
    const mockKv = createInMemoryKvStore();
    const storage = createStorageService(null, mockKv.kv);
    assert.equal(storage.getRosterCleared(), false);
    storage.setRosterCleared(true);
    assert.equal(storage.getRosterCleared(), true);
    storage.setRosterCleared(false);
    assert.equal(storage.getRosterCleared(), false);
  });

  it('reports driver and fallback failures through optional onError callback', async () => {
    const errors: string[] = [];
    const mockDriver = createMockPersistenceDriver({ shouldThrow: true });
    const mockKv = createInMemoryKvStore({ shouldThrow: true });
    const storage = createStorageService(mockDriver.driver, mockKv.kv, {
      onError: (op) => errors.push(op),
    });

    await storage.saveCharacters([createEmptyCharacter({ id: 'c3', name: 'Err' })]);
    const loaded = await storage.loadCharacters();

    assert.equal(loaded, null);
    assert.deepEqual(errors, [
      'save-driver:characters',
      'save-fallback:characters',
      'load-driver:characters',
      'load-fallback:characters',
    ]);
  });
});
