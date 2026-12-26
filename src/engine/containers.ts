import type { InventoryContainer, InventoryItem } from '../types/dnd';

export function roundWeight(value: number): number {
  return Math.round(value * 10) / 10;
}

function buildContainerMap(containers: InventoryContainer[]): Map<string, InventoryContainer> {
  const map = new Map<string, InventoryContainer>();
  for (const c of containers) map.set(c.id, c);
  return map;
}

/**
 * Returns the parentId if it resolves to an existing container without forming a cycle;
 * otherwise returns null so corrupted/imported trees stay safe to traverse.
 */
function resolveSafeParentId(
  container: InventoryContainer,
  map: Map<string, InventoryContainer>
): string | null {
  if (!container.parentId || !map.has(container.parentId) || container.parentId === container.id) {
    return null;
  }
  const seen = new Set<string>([container.id]);
  let cursor: string | null | undefined = container.parentId;
  while (cursor) {
    if (seen.has(cursor)) return null;
    seen.add(cursor);
    cursor = map.get(cursor)?.parentId ?? null;
  }
  return container.parentId;
}

/** Clears missing or cyclic parent references across a container list. */
export function sanitizeContainers(containers: InventoryContainer[]): InventoryContainer[] {
  const map = buildContainerMap(containers);
  return containers.map((c) => {
    const safeParent = resolveSafeParentId(c, map);
    return safeParent === (c.parentId ?? null) ? c : { ...c, parentId: safeParent };
  });
}

/** Lists all containers that can validly act as the parent of `targetId` (excludes self and descendants). */
export function getValidParentContainers(
  containers: InventoryContainer[],
  targetId?: string
): InventoryContainer[] {
  if (!targetId) return containers;
  const map = buildContainerMap(containers);
  const blocked = new Set<string>([targetId]);

  let changed = true;
  while (changed) {
    changed = false;
    for (const c of containers) {
      if (!blocked.has(c.id) && c.parentId && map.has(c.parentId) && blocked.has(c.parentId)) {
        blocked.add(c.id);
        changed = true;
      }
    }
  }

  return containers.filter((c) => !blocked.has(c.id));
}

export function getChildContainers(
  containers: InventoryContainer[],
  parentId: string | null
): InventoryContainer[] {
  const map = buildContainerMap(containers);
  return containers.filter((c) => resolveSafeParentId(c, map) === parentId);
}

export function getItemsInContainer(
  items: InventoryItem[],
  containers: InventoryContainer[],
  containerId: string | null
): InventoryItem[] {
  const map = buildContainerMap(containers);
  if (containerId === null) {
    return items.filter((it) => !it.containerId || !map.has(it.containerId));
  }
  return items.filter((it) => it.containerId === containerId);
}

/** Raw physical weight of everything inside `containerId` (items + nested containers & their contents). */
export function getContainerContentsWeight(
  containerId: string,
  items: InventoryItem[],
  containers: InventoryContainer[],
  visited = new Set<string>()
): number {
  if (visited.has(containerId)) return 0;
  visited.add(containerId);

  const directItemsWeight = items
    .filter((it) => it.containerId === containerId)
    .reduce((sum, it) => sum + Math.max(0, it.qty) * Math.max(0, it.weight), 0);

  const children = getChildContainers(containers, containerId);
  const childrenWeight = children.reduce(
    (sum, child) =>
      sum +
      Math.max(0, child.weight) +
      getContainerContentsWeight(child.id, items, containers, visited),
    0
  );

  return roundWeight(directItemsWeight + childrenWeight);
}

/** Weight a container contributes to character carrying capacity, honoring its `weightRule`. */
export function getContainerCarriedWeight(
  containerId: string,
  items: InventoryItem[],
  containers: InventoryContainer[],
  visited = new Set<string>()
): number {
  if (visited.has(containerId)) return 0;
  visited.add(containerId);

  const container = containers.find((c) => c.id === containerId);
  if (!container) return 0;

  if (container.weightRule === 'stored') {
    return 0;
  }

  const ownWeight = Math.max(0, container.weight);
  if (container.weightRule === 'weightless-contents') {
    return roundWeight(ownWeight);
  }

  const directItemsWeight = items
    .filter((it) => it.containerId === containerId)
    .reduce((sum, it) => sum + Math.max(0, it.qty) * Math.max(0, it.weight), 0);

  const children = getChildContainers(containers, containerId);
  const childrenCarriedWeight = children.reduce(
    (sum, child) => sum + getContainerCarriedWeight(child.id, items, containers, visited),
    0
  );

  return roundWeight(ownWeight + directItemsWeight + childrenCarriedWeight);
}

/** Raw physical weight of all items plus all container empty weights. */
export function getTotalRawWeight(
  items: InventoryItem[],
  containers: InventoryContainer[] = []
): number {
  const itemWeight = items.reduce(
    (sum, it) => sum + Math.max(0, it.qty) * Math.max(0, it.weight),
    0
  );
  const bagWeight = containers.reduce((sum, c) => sum + Math.max(0, c.weight), 0);
  return roundWeight(itemWeight + bagWeight);
}

/** Total encumbrance weight counting toward STR × 15 carrying capacity. */
export function getTotalCarriedWeight(
  items: InventoryItem[],
  containers: InventoryContainer[] = []
): number {
  if (containers.length === 0) {
    return roundWeight(
      items.reduce((sum, it) => sum + Math.max(0, it.qty) * Math.max(0, it.weight), 0)
    );
  }

  const unassignedWeight = getItemsInContainer(items, containers, null).reduce(
    (sum, it) => sum + Math.max(0, it.qty) * Math.max(0, it.weight),
    0
  );

  const roots = getChildContainers(containers, null);
  const rootsCarried = roots.reduce(
    (sum, root) => sum + getContainerCarriedWeight(root.id, items, containers),
    0
  );

  return roundWeight(unassignedWeight + rootsCarried);
}

/** Recursive item count inside a container. */
export function getContainerItemCount(
  containerId: string,
  items: InventoryItem[],
  containers: InventoryContainer[],
  visited = new Set<string>()
): number {
  if (visited.has(containerId)) return 0;
  visited.add(containerId);

  const direct = items.filter((it) => it.containerId === containerId).length;
  const children = getChildContainers(containers, containerId);
  return (
    direct +
    children.reduce(
      (sum, child) => sum + getContainerItemCount(child.id, items, containers, visited),
      0
    )
  );
}

/** Safely deletes a container by promoting its direct items and child containers to its parent. */
export function deleteContainerSafe(
  containers: InventoryContainer[],
  items: InventoryItem[],
  targetId: string
): {
  containers: InventoryContainer[];
  items: InventoryItem[];
  movedItemCount: number;
  movedBagCount: number;
  promotedToName: string;
} {
  const map = buildContainerMap(containers);
  const target = map.get(targetId);
  if (!target) {
    return {
      containers,
      items,
      movedItemCount: 0,
      movedBagCount: 0,
      promotedToName: 'On Person',
    };
  }

  const nextParentId = resolveSafeParentId(target, map);
  const promotedToName = nextParentId ? map.get(nextParentId)?.name ?? 'On Person' : 'On Person';

  let movedBagCount = 0;
  const nextContainers = containers
    .filter((c) => c.id !== targetId)
    .map((c) => {
      if (c.parentId === targetId) {
        movedBagCount += 1;
        return { ...c, parentId: nextParentId };
      }
      return c;
    });

  let movedItemCount = 0;
  const nextItems = items.map((it) => {
    if (it.containerId === targetId) {
      movedItemCount += 1;
      return { ...it, containerId: nextParentId };
    }
    return it;
  });

  return {
    containers: nextContainers,
    items: nextItems,
    movedItemCount,
    movedBagCount,
    promotedToName,
  };
}
