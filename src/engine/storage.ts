import type { Character, CompendiumEntry, DiceRollResult } from '../types/dnd';
import type { KeyValueStore, PersistenceDriver, StoreName } from './ports';

const DB_NAME = 'grimoire_db';
const DB_VERSION = 1;
const STORE_CHARACTERS: StoreName = 'characters';
const STORE_COMPENDIUM: StoreName = 'compendium';
const STORE_HISTORY: StoreName = 'rollHistory';

const LS_CHARACTERS = 'grimoire_fallback_characters';
const LS_COMPENDIUM = 'grimoire_fallback_compendium';
const LS_HISTORY = 'grimoire_fallback_history';
const LS_THEME = 'grimoire_theme';
const LS_ACTIVE_ID = 'grimoire_active_id';
const LS_ROSTER_CLEARED = 'grimoire_roster_cleared';

export const MAX_ROLL_HISTORY = 60;

export interface StorageService {
  loadCharacters(): Promise<Character[] | null>;
  saveCharacters(characters: Character[]): Promise<void>;
  loadCompendium(): Promise<CompendiumEntry[] | null>;
  saveCompendium(entries: CompendiumEntry[]): Promise<void>;
  loadRollHistory(): Promise<DiceRollResult[]>;
  saveRollHistory(history: DiceRollResult[]): Promise<void>;
  getSavedTheme(): 'dark' | 'light';
  setSavedTheme(theme: 'dark' | 'light'): void;
  getSavedActiveId(): string | null;
  setSavedActiveId(id: string): void;
  getRosterCleared(): boolean;
  setRosterCleared(cleared: boolean): void;
}

const STORE_TO_FALLBACK_KEY: Record<StoreName, string> = {
  characters: LS_CHARACTERS,
  compendium: LS_COMPENDIUM,
  rollHistory: LS_HISTORY,
};

export interface StorageServiceOptions {
  onError?: (operation: string, error: unknown) => void;
}

function readFallbackArray<T>(
  kv: KeyValueStore,
  store: StoreName,
  onError?: (operation: string, error: unknown) => void
): T[] | null {
  try {
    const raw = kv.get(STORE_TO_FALLBACK_KEY[store]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch (err) {
    onError?.(`load-fallback:${store}`, err);
    return null;
  }
}

function writeFallbackArray<T>(
  kv: KeyValueStore,
  store: StoreName,
  items: T[],
  onError?: (operation: string, error: unknown) => void
): void {
  try {
    kv.set(STORE_TO_FALLBACK_KEY[store], JSON.stringify(items));
  } catch (err) {
    onError?.(`save-fallback:${store}`, err);
  }
}

export function createStorageService(
  driver: PersistenceDriver | null,
  kv: KeyValueStore,
  options?: StorageServiceOptions
): StorageService {
  const onError = options?.onError;

  async function loadCollection<T>(store: StoreName): Promise<T[] | null> {
    if (driver) {
      try {
        const rows = await driver.readAll<T>(store);
        if (rows.length > 0) return rows;
        return null;
      } catch (err) {
        onError?.(`load-driver:${store}`, err);
      }
    }
    const fallback = readFallbackArray<T>(kv, store, onError);
    return fallback && fallback.length > 0 ? fallback : null;
  }

  async function saveCollection<T>(store: StoreName, items: T[]): Promise<void> {
    if (driver) {
      try {
        await driver.replaceAll(store, items);
        return;
      } catch (err) {
        onError?.(`save-driver:${store}`, err);
      }
    }
    writeFallbackArray(kv, store, items, onError);
  }

  return {
    loadCharacters: () => loadCollection<Character>(STORE_CHARACTERS),
    saveCharacters: (characters) => saveCollection(STORE_CHARACTERS, characters),
    loadCompendium: () => loadCollection<CompendiumEntry>(STORE_COMPENDIUM),
    saveCompendium: (entries) => saveCollection(STORE_COMPENDIUM, entries),

    async loadRollHistory(): Promise<DiceRollResult[]> {
      if (driver) {
        try {
          const rows = await driver.readAll<{ key: string; items: DiceRollResult[] }>(STORE_HISTORY);
          const match = rows.find((r) => r.key === 'latest');
          return match?.items ?? [];
        } catch (err) {
          onError?.('load-driver:rollHistory', err);
        }
      }
      return readFallbackArray<DiceRollResult>(kv, STORE_HISTORY, onError) ?? [];
    },

    async saveRollHistory(history: DiceRollResult[]): Promise<void> {
      const trimmed = history.slice(0, MAX_ROLL_HISTORY);
      if (driver) {
        try {
          await driver.replaceAll(STORE_HISTORY, [{ key: 'latest', items: trimmed }]);
          return;
        } catch (err) {
          onError?.('save-driver:rollHistory', err);
        }
      }
      writeFallbackArray(kv, STORE_HISTORY, trimmed, onError);
    },

    getSavedTheme(): 'dark' | 'light' {
      try {
        return kv.get(LS_THEME) === 'light' ? 'light' : 'dark';
      } catch {
        return 'dark';
      }
    },

    setSavedTheme(theme: 'dark' | 'light'): void {
      try {
        kv.set(LS_THEME, theme);
      } catch {
        // Ignore unavailable storage
      }
    },

    getSavedActiveId(): string | null {
      try {
        return kv.get(LS_ACTIVE_ID);
      } catch {
        return null;
      }
    },

    setSavedActiveId(id: string): void {
      try {
        kv.set(LS_ACTIVE_ID, id);
      } catch {
        // Ignore unavailable storage
      }
    },

    getRosterCleared(): boolean {
      try {
        return kv.get(LS_ROSTER_CLEARED) === '1';
      } catch {
        return false;
      }
    },

    setRosterCleared(cleared: boolean): void {
      try {
        kv.set(LS_ROSTER_CLEARED, cleared ? '1' : '0');
      } catch {
        // Ignore unavailable storage
      }
    },
  };
}

let cachedDbPromise: Promise<IDBDatabase | null> | null = null;

function openIndexedDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (cachedDbPromise) return cachedDbPromise;

  cachedDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CHARACTERS)) {
          db.createObjectStore(STORE_CHARACTERS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_COMPENDIUM)) {
          db.createObjectStore(STORE_COMPENDIUM, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_HISTORY)) {
          db.createObjectStore(STORE_HISTORY, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          cachedDbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          cachedDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        cachedDbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        cachedDbPromise = null;
        resolve(null);
      };
    } catch {
      cachedDbPromise = null;
      resolve(null);
    }
  });

  return cachedDbPromise;
}

const indexedDbDriver: PersistenceDriver = {
  async readAll<T>(storeName: StoreName): Promise<T[]> {
    const db = await openIndexedDB();
    if (!db) throw new Error('IndexedDB unavailable');
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve((req.result as T[]) ?? []);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  },
  async replaceAll<T>(storeName: StoreName, items: T[]): Promise<void> {
    const db = await openIndexedDB();
    if (!db) throw new Error('IndexedDB unavailable');
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.clear();
        for (const item of items) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      } catch (err) {
        reject(err);
      }
    });
  },
};

const browserKvStore: KeyValueStore = {
  get: (key: string) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(key)),
  set: (key: string, value: string) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  },
};

const defaultStorage = createStorageService(indexedDbDriver, browserKvStore);

export const loadCharacters = () => defaultStorage.loadCharacters();
export const saveCharacters = (characters: Character[]) => defaultStorage.saveCharacters(characters);
export const loadCompendium = () => defaultStorage.loadCompendium();
export const saveCompendium = (entries: CompendiumEntry[]) => defaultStorage.saveCompendium(entries);
export const loadRollHistory = () => defaultStorage.loadRollHistory();
export const saveRollHistory = (history: DiceRollResult[]) => defaultStorage.saveRollHistory(history);
export const getSavedTheme = () => defaultStorage.getSavedTheme();
export const setSavedTheme = (theme: 'dark' | 'light') => defaultStorage.setSavedTheme(theme);
export const getSavedActiveId = () => defaultStorage.getSavedActiveId();
export const setSavedActiveId = (id: string) => defaultStorage.setSavedActiveId(id);
export const getRosterCleared = () => defaultStorage.getRosterCleared();
export const setRosterCleared = (cleared: boolean) => defaultStorage.setRosterCleared(cleared);
