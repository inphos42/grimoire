import type {
  Clock,
  IdGenerator,
  KeyValueStore,
  PersistenceDriver,
  RandomSource,
  StoreName,
  XmlParser,
} from '../../src/engine/ports';

export function createStubRng(sequence: number[]) {
  let cursor = 0;
  const calls: { min: number; max: number; returned: number }[] = [];
  const rng: RandomSource = {
    nextInt(min: number, max: number): number {
      const val = sequence[cursor % sequence.length];
      cursor += 1;
      calls.push({ min, max, returned: val });
      return val;
    },
  };
  return { rng, calls };
}

export function createStubClock(
  iso = '2026-12-24T12:00:00.000Z',
  label = '12:00'
) {
  let isoCalls = 0;
  let labelCalls = 0;
  const clock: Clock = {
    now: () => new Date(iso),
    isoNow: () => {
      isoCalls += 1;
      return iso;
    },
    timeLabel: () => {
      labelCalls += 1;
      return label;
    },
  };
  return {
    clock,
    get isoCalls() {
      return isoCalls;
    },
    get labelCalls() {
      return labelCalls;
    },
  };
}

export function createSequentialIdGenerator() {
  let seq = 1;
  const calls: string[] = [];
  const idGenerator: IdGenerator = {
    next(prefix = 'id'): string {
      calls.push(prefix);
      return `${prefix}-${seq++}`;
    },
  };
  return { idGenerator, calls };
}

export function createMockPersistenceDriver(options?: {
  shouldThrow?: boolean;
}) {
  const data = new Map<StoreName, unknown[]>();
  const readCalls: StoreName[] = [];
  const writeCalls: { store: StoreName; items: unknown[] }[] = [];
  let shouldThrow = options?.shouldThrow ?? false;

  const driver: PersistenceDriver = {
    async readAll<T>(store: StoreName): Promise<T[]> {
      readCalls.push(store);
      if (shouldThrow) throw new Error('Simulated driver read failure');
      return (data.get(store) as T[]) ?? [];
    },
    async replaceAll<T>(store: StoreName, items: T[]): Promise<void> {
      writeCalls.push({ store, items: [...items] });
      if (shouldThrow) throw new Error('Simulated driver write failure');
      data.set(store, [...items]);
    },
  };

  return {
    driver,
    data,
    readCalls,
    writeCalls,
    setShouldThrow(value: boolean) {
      shouldThrow = value;
    },
  };
}

export function createInMemoryKvStore(options?: { shouldThrow?: boolean }) {
  const map = new Map<string, string>();
  const getCalls: string[] = [];
  const setCalls: { key: string; value: string }[] = [];
  let shouldThrow = options?.shouldThrow ?? false;

  const kv: KeyValueStore = {
    get(key: string): string | null {
      getCalls.push(key);
      if (shouldThrow) throw new Error('Simulated KV read failure');
      return map.has(key) ? map.get(key)! : null;
    },
    set(key: string, value: string): void {
      setCalls.push({ key, value });
      if (shouldThrow) throw new Error('Simulated KV write failure');
      map.set(key, value);
    },
  };

  return {
    kv,
    map,
    getCalls,
    setCalls,
    setShouldThrow(value: boolean) {
      shouldThrow = value;
    },
  };
}

interface FakeNode {
  tag: string;
  text?: string;
  children?: FakeNode[];
}

function makeFakeElement(node: FakeNode): Element {
  const children = node.children ?? [];
  const matchesSimpleSelector = (child: FakeNode, selector: string): boolean => {
    const cleaned = selector.replace(/^:scope\s*>\s*/, '').trim();
    return child.tag === cleaned;
  };

  const queryAll = (selector: string): Element[] => {
    const alternatives = selector.split(',').map((s) => s.trim());
    const matched: Element[] = [];
    for (const alt of alternatives) {
      if (alt.startsWith(':scope >')) {
        for (const child of children) {
          if (matchesSimpleSelector(child, alt)) {
            matched.push(makeFakeElement(child));
          }
        }
      } else if (alt.includes('>')) {
        const [parentTag, childTag] = alt.split('>').map((s) => s.trim());
        const visit = (cur: FakeNode) => {
          if (cur.tag === parentTag) {
            for (const c of cur.children ?? []) {
              if (c.tag === childTag) matched.push(makeFakeElement(c));
            }
          }
          for (const c of cur.children ?? []) visit(c);
        };
        visit(node);
      } else {
        const visit = (cur: FakeNode) => {
          if (cur.tag === alt) matched.push(makeFakeElement(cur));
          for (const c of cur.children ?? []) visit(c);
        };
        visit(node);
      }
    }
    return matched;
  };

  return {
    textContent: node.text ?? children.map((c) => c.text ?? '').join(''),
    querySelector(selector: string): Element | null {
      const all = queryAll(selector);
      return all.length > 0 ? all[0] : null;
    },
    querySelectorAll(selector: string): NodeListOf<Element> {
      return queryAll(selector) as unknown as NodeListOf<Element>;
    },
  } as unknown as Element;
}

export function createStubXmlParser(rootNode: FakeNode) {
  const received: string[] = [];
  const fakeDoc = makeFakeElement({ tag: '#document', children: [rootNode] }) as unknown as Document;
  const xmlParser: XmlParser = {
    parse(xmlText: string): Document {
      received.push(xmlText);
      return fakeDoc;
    },
  };
  return { xmlParser, received };
}
