export type StoreName = 'characters' | 'compendium' | 'rollHistory';

export interface Clock {
  now(): Date;
  isoNow(): string;
  timeLabel(): string;
}

export interface IdGenerator {
  next(prefix?: string): string;
}

export interface RandomSource {
  nextInt(minInclusive: number, maxInclusive: number): number;
}

export interface XmlParser {
  parse(xmlText: string): Document;
}

export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

export interface PersistenceDriver {
  readAll<T>(store: StoreName): Promise<T[]>;
  replaceAll<T>(store: StoreName, items: T[]): Promise<void>;
}

export const systemClock: Clock = {
  now: () => new Date(),
  isoNow: () => new Date().toISOString(),
  timeLabel: () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
};

export const defaultIdGenerator: IdGenerator = {
  next: (prefix = 'id') =>
    `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
};

export const mathRandomSource: RandomSource = {
  nextInt: (minInclusive: number, maxInclusive: number) =>
    Math.floor(Math.random() * (maxInclusive - minInclusive + 1)) + minInclusive,
};

export const browserXmlParser: XmlParser = {
  parse: (xmlText: string) => new DOMParser().parseFromString(xmlText, 'application/xml'),
};
