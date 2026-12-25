import { useState } from 'react';
import { Coins, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Character, CoinPurse, InventoryItem, ItemCategory } from '../types/dnd';
import {
  getAttunedCount,
  getCarryingCapacity,
  getTotalGold,
  getTotalWeight,
  ITEM_CATEGORIES,
  uid,
} from '../engine/rules';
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

  const capacity = getCarryingCapacity(character.abilities.str);
  const weight = getTotalWeight(character.inventory);
  const loadPct = capacity > 0 ? Math.min(100, (weight / capacity) * 100) : 0;
  const overCapacity = weight > capacity;
  const totalGP = getTotalGold(character.coins);
  const attunedCount = getAttunedCount(character.inventory);

  const saveItem = (entry: InventoryItem) => {
    const normalized: InventoryItem = {
      ...entry,
      qty: Math.max(1, Math.floor(entry.qty || 1)),
    };
    const exists = character.inventory.some((i) => i.id === normalized.id);
    const next = exists
      ? character.inventory.map((i) => (i.id === normalized.id ? normalized : i))
      : [...character.inventory, normalized];
    onChange({ ...character, inventory: next, updatedAt: new Date().toISOString() });
    setEditingItem(null);
  };

  const toggleEquipped = (id: string) => {
    onChange({
      ...character,
      inventory: character.inventory.map((i) =>
        i.id === id ? { ...i, equipped: !i.equipped } : i
      ),
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleAttuned = (item: InventoryItem) => {
    if (!item.attuned && attunedCount >= character.attunementLimit) {
      onNotify(`Attunement limit reached (${attunedCount}/${character.attunementLimit}).`);
      return;
    }
    onChange({
      ...character,
      inventory: character.inventory.map((i) =>
        i.id === item.id
          ? {
              ...i,
              attuned: !i.attuned,
              requiresAttunement: !i.attuned ? true : i.requiresAttunement,
            }
          : i
      ),
      updatedAt: new Date().toISOString(),
    });
  };

  const adjustQty = (id: string, delta: number) => {
    onChange({
      ...character,
      inventory: character.inventory.map((i) =>
        i.id === id ? { ...i, qty: Math.max(0, i.qty + delta) } : i
      ),
      updatedAt: new Date().toISOString(),
    });
  };

  const deleteItem = (id: string) => {
    onChange({
      ...character,
      inventory: character.inventory.filter((i) => i.id !== id),
      updatedAt: new Date().toISOString(),
    });
  };

  const filteredItems =
    categoryFilter === 'All'
      ? character.inventory
      : character.inventory.filter((i) => i.category === categoryFilter);

  return (
    <div className="space-y-5">
      {/* Carrying Capacity, Attunement, Coins */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="codex-card p-5 lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[var(--muted)]">Carrying Capacity (STR × 15)</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
                {Math.round(weight * 10) / 10}{' '}
                <span className="text-sm font-normal text-[var(--muted)]">/ {capacity} lb</span>
              </div>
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
              Encumbered: carrying {Math.round((weight - capacity) * 10) / 10} lb above capacity.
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
                    onChange({
                      ...character,
                      coins: {
                        ...character.coins,
                        [key]: Math.max(0, Number(e.target.value) || 0),
                      },
                      updatedAt: new Date().toISOString(),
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
                })
              }
              className="codex-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Item
            </button>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <p className="text-sm text-[var(--muted)] py-8 text-center">
            No items in this category yet.
          </p>
        ) : (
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
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--hover)]/60 transition-colors">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-[var(--text)]">{item.name}</div>
                      <div className="text-xs text-[var(--muted)]">
                        {item.category}
                        {item.notes ? ` · ${item.notes}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        <button
                          type="button"
                          onClick={() => adjustQty(item.id, -1)}
                          className="w-6 h-6 rounded border border-[var(--border-strong)] hover:border-[var(--primary)]"
                        >
                          -
                        </button>
                        <span className="w-6 text-center">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => adjustQty(item.id, 1)}
                          className="w-6 h-6 rounded border border-[var(--border-strong)] hover:border-[var(--primary)]"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-xs text-[var(--muted)] tabular-nums">
                      {Math.round(item.weight * item.qty * 10) / 10} lb
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-xs text-[var(--muted)] tabular-nums">
                      {Math.round(item.value * item.qty * 100) / 100} GP
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleEquipped(item.id)}
                          className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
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
                          className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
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
            onChange={(e) =>
              onChange({ ...character, notes: e.target.value, updatedAt: new Date().toISOString() })
            }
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
            onChange={(e) =>
              onChange({
                ...character,
                backstory: e.target.value,
                updatedAt: new Date().toISOString(),
              })
            }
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
    </div>
  );
}
