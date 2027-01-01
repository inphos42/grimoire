import { useState } from 'react';
import {
  Archive,
  Backpack,
  ChevronDown,
  ChevronRight,
  Coins,
  PackagePlus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  Character,
  CoinPurse,
  ContainerWeightRule,
  InventoryContainer,
  InventoryItem,
  ItemCategory,
} from '../types/dnd';
import {
  getAttunedCount,
  getCarryingCapacity,
  getTotalGold,
  ITEM_CATEGORIES,
  uid,
} from '../engine/rules';
import {
  deleteContainerSafe,
  getChildContainers,
  getContainerCarriedWeight,
  getContainerContentsWeight,
  getContainerItemCount,
  getItemsInContainer,
  getTotalCarriedWeight,
  getTotalRawWeight,
  getValidParentContainers,
  roundWeight,
} from '../engine/containers';
import {
  CONTAINER_PRESETS_2024,
  CONTAINER_WEIGHT_RULES,
  type ContainerPreset,
} from '../data/containers';
import { Modal } from './Modal';

const COIN_FIELDS: { key: keyof CoinPurse; label: string }[] = [
  { key: 'cp', label: 'CP' },
  { key: 'sp', label: 'SP' },
  { key: 'ep', label: 'EP' },
  { key: 'gp', label: 'GP' },
  { key: 'pp', label: 'PP' },
];

export function GearTab({
  character,
  onChange,
  onNotify,
}: {
  character: Character;
  onChange: (updated: Character) => void;
  onNotify: (msg: string) => void;
}) {
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | 'All'>('All');
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [editingContainer, setEditingContainer] = useState<InventoryContainer | null>(null);
  const [isNewContainer, setIsNewContainer] = useState(false);

  const containers = character.containers ?? [];
  const capacity = getCarryingCapacity(character.abilities.str);
  const carriedWeight = getTotalCarriedWeight(character.inventory, containers);
  const rawWeight = getTotalRawWeight(character.inventory, containers);
  const excludedWeight = roundWeight(Math.max(0, rawWeight - carriedWeight));
  const loadPct = capacity > 0 ? Math.min(100, (carriedWeight / capacity) * 100) : 0;
  const overCapacity = carriedWeight > capacity;
  const totalGP = getTotalGold(character.coins);
  const attunedCount = getAttunedCount(character.inventory);

  const touchChar = (partial: Partial<Character>) => {
    onChange({ ...character, ...partial, updatedAt: new Date().toISOString() });
  };

  const saveItem = (entry: InventoryItem) => {
    const normalized: InventoryItem = {
      ...entry,
      qty: Math.max(1, Math.floor(entry.qty || 1)),
      containerId: entry.containerId || null,
    };
    const exists = character.inventory.some((i) => i.id === normalized.id);
    const next = exists
      ? character.inventory.map((i) => (i.id === normalized.id ? normalized : i))
      : [...character.inventory, normalized];
    touchChar({ inventory: next });
    setEditingItem(null);
  };

  const moveItemToContainer = (itemId: string, containerId: string | null) => {
    touchChar({
      inventory: character.inventory.map((i) =>
        i.id === itemId ? { ...i, containerId: containerId || null } : i
      ),
    });
  };

  const toggleEquipped = (id: string) => {
    touchChar({
      inventory: character.inventory.map((i) =>
        i.id === id ? { ...i, equipped: !i.equipped } : i
      ),
    });
  };

  const toggleAttuned = (item: InventoryItem) => {
    if (!item.attuned && attunedCount >= character.attunementLimit) {
      onNotify(`Attunement limit reached (${attunedCount}/${character.attunementLimit}).`);
      return;
    }
    touchChar({
      inventory: character.inventory.map((i) =>
        i.id === item.id
          ? {
              ...i,
              attuned: !i.attuned,
              requiresAttunement: !i.attuned ? true : i.requiresAttunement,
            }
          : i
      ),
    });
  };

  const adjustQty = (id: string, delta: number) => {
    touchChar({
      inventory: character.inventory.map((i) =>
        i.id === id ? { ...i, qty: Math.max(0, i.qty + delta) } : i
      ),
    });
  };

  const deleteItem = (id: string) => {
    touchChar({
      inventory: character.inventory.filter((i) => i.id !== id),
    });
  };

  const openNewContainer = (parentId: string | null = null) => {
    setIsNewContainer(true);
    setEditingContainer({
      id: uid('bag'),
      name: '',
      parentId,
      weight: 0,
      capacity: null,
      weightRule: 'normal',
      collapsed: false,
      notes: '',
    });
  };

  const openEditContainer = (container: InventoryContainer) => {
    setIsNewContainer(false);
    setEditingContainer({ ...container });
  };

  const saveContainer = (entry: InventoryContainer) => {
    const normalized: InventoryContainer = {
      ...entry,
      name: entry.name.trim(),
      parentId: entry.parentId || null,
      weight: Math.max(0, entry.weight || 0),
      capacity:
        entry.capacity === null || entry.capacity === undefined
          ? null
          : Math.max(0, entry.capacity),
      notes: entry.notes?.trim() || undefined,
    };
    const exists = containers.some((c) => c.id === normalized.id);
    const next = exists
      ? containers.map((c) => (c.id === normalized.id ? normalized : c))
      : [...containers, normalized];
    touchChar({ containers: next });
    setEditingContainer(null);
  };

  const toggleContainerCollapsed = (containerId: string) => {
    touchChar({
      containers: containers.map((c) =>
        c.id === containerId ? { ...c, collapsed: !c.collapsed } : c
      ),
    });
  };

  const handleDeleteContainer = (container: InventoryContainer) => {
    const result = deleteContainerSafe(containers, character.inventory, container.id);
    touchChar({ containers: result.containers, inventory: result.items });
    if (result.movedItemCount > 0 || result.movedBagCount > 0) {
      const parts: string[] = [];
      if (result.movedItemCount > 0) parts.push(`${result.movedItemCount} item(s)`);
      if (result.movedBagCount > 0) parts.push(`${result.movedBagCount} sub-bag(s)`);
      onNotify(`Removed ${container.name}. Moved ${parts.join(' and ')} to ${result.promotedToName}.`);
    } else {
      onNotify(`Removed ${container.name}.`);
    }
  };

  const matchesCategory = (item: InventoryItem) =>
    categoryFilter === 'All' || item.category === categoryFilter;

  const filteredItems = character.inventory.filter(matchesCategory);
  const unassignedItems = getItemsInContainer(character.inventory, containers, null).filter(
    matchesCategory
  );
  const rootContainers = getChildContainers(containers, null);

  const renderItemTable = (items: InventoryItem[]) => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse min-w-[600px]">
        <thead>
          <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--muted)]">
            <th className="py-2 pr-3 font-medium">Item</th>
            <th className="py-2 px-2 font-medium">Qty</th>
            <th className="py-2 px-2 font-medium text-right">Weight</th>
            <th className="py-2 px-2 font-medium text-right">Value</th>
            <th className="py-2 px-2 font-medium text-center">State</th>
            <th className="py-2 pl-2 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {items.map((item) => (
            <tr key={item.id} className="hover:bg-[var(--hover)]/60 transition-colors">
              <td className="py-2.5 pr-3">
                <div className="font-medium text-[var(--text)]">{item.name}</div>
                <div className="text-xs text-[var(--muted)] flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5">
                  <span>
                    {item.category}
                    {item.notes ? ` · ${item.notes}` : ''}
                  </span>
                  {containers.length > 0 && (
                    <select
                      aria-label={`Location for ${item.name}`}
                      value={item.containerId ?? ''}
                      onChange={(e) => moveItemToContainer(item.id, e.target.value || null)}
                      className="codex-input px-1.5 py-0.5 text-[11px] max-w-[160px]"
                    >
                      <option value="">On Person</option>
                      {containers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </td>
              <td className="py-2.5 px-2">
                <div className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${item.name}`}
                    onClick={() => adjustQty(item.id, -1)}
                    className="min-w-[32px] min-h-[32px] rounded border border-[var(--border-strong)] hover:border-[var(--primary)]"
                  >
                    -
                  </button>
                  <span className="w-6 text-center">{item.qty}</span>
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${item.name}`}
                    onClick={() => adjustQty(item.id, 1)}
                    className="min-w-[32px] min-h-[32px] rounded border border-[var(--border-strong)] hover:border-[var(--primary)]"
                  >
                    +
                  </button>
                </div>
              </td>
              <td className="py-2.5 px-2 text-right font-mono text-xs text-[var(--muted)] tabular-nums">
                {roundWeight(item.weight * item.qty)} lb
              </td>
              <td className="py-2.5 px-2 text-right font-mono text-xs text-[var(--muted)] tabular-nums">
                {Math.round(item.value * item.qty * 100) / 100} GP
              </td>
              <td className="py-2.5 px-2 text-center">
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleEquipped(item.id)}
                    className={`min-h-[32px] px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                      item.equipped
                        ? 'border-[var(--tertiary)] text-[var(--tertiary)] bg-[var(--tertiary)]/10'
                        : 'border-[var(--border)] text-[var(--muted)]'
                    }`}
                  >
                    {item.equipped ? 'Equipped' : 'Stowed'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAttuned(item)}
                    className={`min-h-[32px] px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                      item.attuned
                        ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary)]/15'
                        : 'border-[var(--border)] text-[var(--muted)]'
                    }`}
                  >
                    {item.attuned ? 'Attuned' : 'Attune'}
                  </button>
                </div>
              </td>
              <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                <button
                  type="button"
                  aria-label={`Edit ${item.name}`}
                  onClick={() => setEditingItem(item)}
                  className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--text)]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${item.name}`}
                  onClick={() => deleteItem(item.id)}
                  className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--crimson)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderContainerNode = (container: InventoryContainer, depth = 0) => {
    const childContainers = getChildContainers(containers, container.id);
    const directItems = getItemsInContainer(character.inventory, containers, container.id).filter(
      matchesCategory
    );
    const contentsWeight = getContainerContentsWeight(container.id, character.inventory, containers);
    const carriedByBag = getContainerCarriedWeight(container.id, character.inventory, containers);
    const totalCount = getContainerItemCount(container.id, character.inventory, containers);
    const hasCapacity = container.capacity !== null && container.capacity !== undefined && container.capacity > 0;
    const isBagOver = hasCapacity && contentsWeight > (container.capacity as number);

    const Icon =
      container.weightRule === 'weightless-contents'
        ? Sparkles
        : container.weightRule === 'stored'
          ? Archive
          : Backpack;

    const ruleMeta = CONTAINER_WEIGHT_RULES.find((r) => r.value === container.weightRule);

    return (
      <div
        key={container.id}
        className={depth > 0 ? 'pl-3 sm:pl-4 border-l border-[var(--border-strong)]/70' : ''}
      >
        <div className="codex-elevated p-3.5 space-y-3">
          {/* Container Header */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => toggleContainerCollapsed(container.id)}
              aria-expanded={!container.collapsed}
              aria-label={`Toggle ${container.name}`}
              className="flex items-start gap-2 text-left min-w-0 flex-1 group"
            >
              <span className="mt-0.5 text-[var(--muted)] group-hover:text-[var(--text)] shrink-0">
                {container.collapsed ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
              <Icon
                className="w-4 h-4 mt-0.5 shrink-0"
                style={{
                  color:
                    container.weightRule === 'weightless-contents'
                      ? 'var(--primary)'
                      : container.weightRule === 'stored'
                        ? 'var(--muted)'
                        : 'var(--tertiary)',
                }}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h3 className="font-display text-sm font-semibold text-[var(--text)]">
                    {container.name}
                  </h3>
                  <span className="font-mono text-[11px] text-[var(--muted)]">
                    ({totalCount} item{totalCount === 1 ? '' : 's'})
                  </span>
                  {container.weightRule !== 'normal' && ruleMeta && (
                    <span
                      className="font-mono text-[11px]"
                      style={{
                        color:
                          container.weightRule === 'weightless-contents'
                            ? 'var(--primary)'
                            : 'var(--muted)',
                      }}
                    >
                      · {ruleMeta.shortLabel}
                    </span>
                  )}
                </div>
                <div className="font-mono text-[11px] text-[var(--muted)] tabular-nums mt-0.5 flex flex-wrap gap-x-2.5 gap-y-0.5">
                  <span className={isBagOver ? 'text-[var(--crimson)] font-semibold' : ''}>
                    Contents: {contentsWeight}
                    {hasCapacity ? ` / ${container.capacity}` : ''} lb
                    {isBagOver ? ' (Over limit)' : ''}
                  </span>
                  <span>
                    Bag: {roundWeight(container.weight)} lb
                  </span>
                  <span className="text-[var(--text)]">
                    Carried:{' '}
                    {container.weightRule === 'stored'
                      ? '0 lb'
                      : container.weightRule === 'weightless-contents'
                        ? `${carriedByBag} lb (bag only)`
                        : `${carriedByBag} lb`}
                  </span>
                </div>
                {container.notes && (
                  <p className="text-[11px] text-[var(--muted)] mt-0.5">{container.notes}</p>
                )}
              </div>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                aria-label={`Add item to ${container.name}`}
                title="Add item inside"
                onClick={() =>
                  setEditingItem({
                    id: uid('inv'),
                    name: '',
                    category: 'Adventuring Gear',
                    qty: 1,
                    weight: 1,
                    value: 1,
                    equipped: false,
                    requiresAttunement: false,
                    attuned: false,
                    containerId: container.id,
                  })
                }
                className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--primary)] hover:bg-[var(--hover)]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Add sub-bag inside ${container.name}`}
                title="Add nested bag"
                onClick={() => openNewContainer(container.id)}
                className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--primary)] hover:bg-[var(--hover)]"
              >
                <PackagePlus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Edit ${container.name}`}
                title="Edit bag"
                onClick={() => openEditContainer(container)}
                className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${container.name}`}
                title="Delete bag (keeps contents)"
                onClick={() => handleDeleteContainer(container)}
                className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--crimson)] hover:bg-[var(--hover)]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {!container.collapsed && (
            <div className="space-y-3 pt-2 border-t border-[var(--border)]">
              {directItems.length > 0 && renderItemTable(directItems)}
              {childContainers.length > 0 && (
                <div className="space-y-2.5">
                  {childContainers.map((child) => renderContainerNode(child, depth + 1))}
                </div>
              )}
              {directItems.length === 0 && childContainers.length === 0 && (
                <p className="text-xs text-[var(--muted)] py-2">
                  {categoryFilter === 'All'
                    ? 'Empty bag. Add items or move gear here.'
                    : `No ${categoryFilter} items in this bag.`}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const applyPresetToEditor = (preset: ContainerPreset) => {
    if (!editingContainer) return;
    setEditingContainer({
      ...editingContainer,
      name: preset.name,
      weight: preset.weight,
      capacity: preset.capacity,
      weightRule: preset.weightRule,
      notes: preset.notes,
    });
  };

  const validParents = editingContainer
    ? getValidParentContainers(containers, isNewContainer ? undefined : editingContainer.id)
    : [];

  return (
    <div className="space-y-5">
      {/* Carrying Capacity, Attunement, Coins */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="codex-card p-5 lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[var(--muted)]">Carrying Capacity (STR × 15)</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
                {carriedWeight}{' '}
                <span className="text-sm font-normal text-[var(--muted)]">/ {capacity} lb</span>
              </div>
              {excludedWeight > 0 && (
                <div className="font-mono text-[11px] text-[var(--muted)] tabular-nums mt-0.5">
                  Total gear: {rawWeight} lb · {excludedWeight} lb excluded
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="text-xs text-[var(--muted)]">Attuned Items</div>
              <div
                className="font-mono text-2xl font-bold tabular-nums mt-0.5"
                style={{
                  color:
                    attunedCount > character.attunementLimit ? 'var(--crimson)' : 'var(--primary)',
                }}
              >
                {attunedCount} / {character.attunementLimit}
              </div>
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-[var(--elevated)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${loadPct}%`,
                backgroundColor: overCapacity
                  ? 'var(--crimson)'
                  : loadPct >= 80
                    ? 'var(--amber)'
                    : 'var(--health)',
              }}
            />
          </div>
          {overCapacity && (
            <p className="text-xs text-[var(--crimson)]">
              Encumbered: carrying {roundWeight(carriedWeight - capacity)} lb above capacity.
            </p>
          )}
        </div>

        <div className="codex-card p-5 lg:col-span-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
              <Coins className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Coin Purse</span>
            </div>
            <div className="font-mono text-sm font-semibold text-[var(--primary)] tabular-nums">
              Total: {totalGP.toLocaleString()} GP
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {COIN_FIELDS.map(({ key, label }) => (
              <label key={key} className="block text-center">
                <span className="text-[11px] font-medium text-[var(--muted)] block mb-1">
                  {label}
                </span>
                <input
                  type="number"
                  min={0}
                  value={character.coins[key]}
                  onChange={(e) =>
                    touchChar({
                      coins: {
                        ...character.coins,
                        [key]: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="codex-input w-full py-1.5 px-1 text-center font-mono text-sm tabular-nums"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Inventory */}
      <section className="codex-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            Inventory ({character.inventory.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ItemCategory | 'All')}
              className="codex-input px-3 py-1.5 text-xs"
              aria-label="Filter inventory by category"
            >
              <option value="All">All Categories</option>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => openNewContainer(null)}
              className="codex-btn-ghost px-3 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <PackagePlus className="w-3.5 h-3.5" /> Add Bag
            </button>
            <button
              type="button"
              onClick={() =>
                setEditingItem({
                  id: uid('inv'),
                  name: '',
                  category: 'Adventuring Gear',
                  qty: 1,
                  weight: 1,
                  value: 1,
                  equipped: false,
                  requiresAttunement: false,
                  attuned: false,
                  containerId: null,
                })
              }
              className="codex-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Item
            </button>
          </div>
        </div>

        {containers.length === 0 ? (
          filteredItems.length === 0 ? (
            <p className="text-sm text-[var(--muted)] py-8 text-center">
              No items in this category yet.
            </p>
          ) : (
            renderItemTable(filteredItems)
          )
        ) : (
          <div className="space-y-4">
            {/* On Person / Unassigned items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  On Person ({unassignedItems.length})
                </h3>
                <span className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                  {roundWeight(unassignedItems.reduce((s, it) => s + it.qty * it.weight, 0))} lb
                </span>
              </div>
              {unassignedItems.length === 0 ? (
                <p className="text-xs text-[var(--muted)] py-2">
                  All matching items are packed inside bags.
                </p>
              ) : (
                renderItemTable(unassignedItems)
              )}
            </div>

            {/* Root Containers Tree */}
            <div className="space-y-3">
              {rootContainers.map((container) => renderContainerNode(container, 0))}
            </div>
          </div>
        )}
      </section>

      {/* Notes & Backstory */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="codex-card p-5 space-y-2">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Campaign Notes
          </h2>
          <textarea
            rows={6}
            value={character.notes}
            onChange={(e) => touchChar({ notes: e.target.value })}
            placeholder="Track quests, NPCs, reminders, and active effects..."
            className="codex-input w-full px-3 py-2.5 text-sm leading-relaxed"
          />
        </div>
        <div className="codex-card p-5 space-y-2">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Backstory
          </h2>
          <textarea
            rows={6}
            value={character.backstory}
            onChange={(e) => touchChar({ backstory: e.target.value })}
            placeholder="Character origins, oaths, allies, and motives..."
            className="codex-input w-full px-3 py-2.5 text-sm leading-relaxed"
          />
        </div>
      </section>

      {/* Item Editor Modal */}
      {editingItem && (
        <Modal
          open
          onClose={() => setEditingItem(null)}
          title="Inventory Item"
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="codex-btn-ghost px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!editingItem.name.trim()}
                onClick={() => saveItem(editingItem)}
                className="codex-btn-primary px-4 py-2 text-sm disabled:opacity-40"
              >
                Save Item
              </button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Item Name</span>
              <input
                type="text"
                value={editingItem.name}
                onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Category</span>
              <select
                value={editingItem.category}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, category: e.target.value as ItemCategory })
                }
                className="codex-input w-full px-3 py-2 mt-1"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Quantity</span>
              <input
                type="number"
                min={1}
                value={editingItem.qty}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, qty: Math.max(1, Number(e.target.value) || 1) })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Weight (lb each)</span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={editingItem.weight}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    weight: Math.max(0, parseFloat(e.target.value) || 0),
                  })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Value (GP each)</span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={editingItem.value}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    value: Math.max(0, parseFloat(e.target.value) || 0),
                  })
                }
                className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
              />
            </label>
            {containers.length > 0 && (
              <label className="block sm:col-span-2">
                <span className="text-xs text-[var(--muted)]">Bag / Location</span>
                <select
                  value={editingItem.containerId ?? ''}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, containerId: e.target.value || null })
                  }
                  className="codex-input w-full px-3 py-2 mt-1"
                >
                  <option value="">On Person (Unassigned)</option>
                  {containers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingItem.equipped}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, equipped: e.target.checked })
                  }
                />
                <span>Equipped</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingItem.requiresAttunement}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      requiresAttunement: e.target.checked,
                      attuned: e.target.checked ? editingItem.attuned : false,
                    })
                  }
                />
                <span>Requires Attunement</span>
              </label>
            </div>
            <label className="block sm:col-span-2">
              <span className="text-xs text-[var(--muted)]">Notes</span>
              <textarea
                rows={3}
                value={editingItem.notes ?? ''}
                onChange={(e) => setEditingItem({ ...editingItem, notes: e.target.value })}
                className="codex-input w-full px-3 py-2 mt-1"
              />
            </label>
          </div>
        </Modal>
      )}

      {/* Container Modal */}
      {editingContainer && (
        <Modal
          open
          onClose={() => setEditingContainer(null)}
          title={isNewContainer ? 'Add Bag or Container' : 'Edit Bag or Container'}
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingContainer(null)}
                className="codex-btn-ghost px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!editingContainer.name.trim()}
                onClick={() => saveContainer(editingContainer)}
                className="codex-btn-primary px-4 py-2 text-sm disabled:opacity-40"
              >
                Save Bag
              </button>
            </>
          }
        >
          <div className="space-y-4 text-sm">
            {isNewContainer && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--muted)]">Quick Presets (2024)</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CONTAINER_PRESETS_2024.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPresetToEditor(preset)}
                      className="codex-elevated p-2.5 text-left hover:border-[var(--primary)] transition-colors"
                    >
                      <div className="font-medium text-xs text-[var(--text)]">{preset.name}</div>
                      <div className="font-mono text-[10px] text-[var(--muted)] mt-0.5 tabular-nums">
                        {preset.weight} lb · max {preset.capacity} lb
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block sm:col-span-2">
                <span className="text-xs text-[var(--muted)]">Container Name</span>
                <input
                  type="text"
                  value={editingContainer.name}
                  placeholder="e.g., Backpack, Bag of Holding, Camp Chest"
                  onChange={(e) =>
                    setEditingContainer({ ...editingContainer, name: e.target.value })
                  }
                  className="codex-input w-full px-3 py-2 mt-1"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs text-[var(--muted)]">Weight Rule</span>
                <select
                  value={editingContainer.weightRule}
                  onChange={(e) =>
                    setEditingContainer({
                      ...editingContainer,
                      weightRule: e.target.value as ContainerWeightRule,
                    })
                  }
                  className="codex-input w-full px-3 py-2 mt-1"
                >
                  {CONTAINER_WEIGHT_RULES.map((rule) => (
                    <option key={rule.value} value={rule.value}>
                      {rule.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[var(--muted)] mt-1">
                  {
                    CONTAINER_WEIGHT_RULES.find((r) => r.value === editingContainer.weightRule)
                      ?.description
                  }
                </p>
              </label>

              <label className="block">
                <span className="text-xs text-[var(--muted)]">Empty Weight (lb)</span>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={editingContainer.weight}
                  onChange={(e) =>
                    setEditingContainer({
                      ...editingContainer,
                      weight: Math.max(0, parseFloat(e.target.value) || 0),
                    })
                  }
                  className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
                />
              </label>

              <label className="block">
                <span className="text-xs text-[var(--muted)]">Capacity Limit (lb, optional)</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  placeholder="Unlimited"
                  value={editingContainer.capacity ?? ''}
                  onChange={(e) =>
                    setEditingContainer({
                      ...editingContainer,
                      capacity:
                        e.target.value === '' ? null : Math.max(0, parseFloat(e.target.value) || 0),
                    })
                  }
                  className="codex-input w-full px-3 py-2 font-mono mt-1 tabular-nums"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs text-[var(--muted)]">Inside Container (Nesting)</span>
                <select
                  value={editingContainer.parentId ?? ''}
                  onChange={(e) =>
                    setEditingContainer({
                      ...editingContainer,
                      parentId: e.target.value || null,
                    })
                  }
                  className="codex-input w-full px-3 py-2 mt-1"
                >
                  <option value="">None (Top-level / On Person)</option>
                  {validParents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs text-[var(--muted)]">Notes</span>
                <textarea
                  rows={2}
                  value={editingContainer.notes ?? ''}
                  onChange={(e) =>
                    setEditingContainer({ ...editingContainer, notes: e.target.value })
                  }
                  className="codex-input w-full px-3 py-2 mt-1"
                />
              </label>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
