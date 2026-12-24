import { useState, useEffect } from 'react';
import type { Character } from '../types/dnd';
import { getProficiencyBonus } from '../engine/rules';
import { Modal } from './Modal';
import { CharacterAvatar } from './GrimoireCrest';

const PORTRAIT_PRESETS = [
  { label: 'Aldric', url: '/src/assets/images/portrait_aldric_1798141195175.jpg' },
  { label: 'Lyra', url: '/src/assets/images/portrait_lyra_1798141194889.jpg' },
  { label: 'Torin', url: '/src/assets/images/portrait_torin_1798141195029.jpg' },
];

export function CharacterModal({
  open,
  mode,
  initial,
  onClose,
  onSave,
}: {
  open: boolean;
  mode: 'create' | 'edit';
  initial: Character;
  onClose: () => void;
  onSave: (updated: Character) => void;
}) {
  const [draft, setDraft] = useState<Character>(initial);

  useEffect(() => {
    if (open) setDraft(initial);
  }, [open, initial]);

  const pb = getProficiencyBonus(draft.level);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const clampedLevel = Math.max(1, Math.min(20, draft.level || 1));
    onSave({
      ...draft,
      name: draft.name.trim(),
      level: clampedLevel,
      hitDice: {
        ...draft.hitDice,
        max: Math.max(1, draft.hitDice.max || clampedLevel),
        current: Math.min(Math.max(1, draft.hitDice.max || clampedLevel), draft.hitDice.current),
      },
      hp: {
        ...draft.hp,
        max: Math.max(1, draft.hp.max || 1),
        current: Math.min(Math.max(1, draft.hp.max || 1), Math.max(0, draft.hp.current)),
      },
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'create' ? 'New Character' : 'Edit Profile'}
      subtitle={`Level ${draft.level} · Proficiency Bonus +${pb}`}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="codex-btn-ghost px-4 py-2 text-sm">
            Cancel
          </button>
          <button type="submit" form="character-profile-form" className="codex-btn-primary px-4 py-2 text-sm">
            {mode === 'create' ? 'Create Character' : 'Save Changes'}
          </button>
        </>
      }
    >
      <form id="character-profile-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4">
          <CharacterAvatar name={draft.name || 'Hero'} portraitUrl={draft.portraitUrl} sizeClass="w-16 h-16" />
          <div className="flex-1 space-y-2">
            <label className="block text-xs text-[var(--muted)]">Portrait URL (optional)</label>
            <input
              type="text"
              value={draft.portraitUrl ?? ''}
              onChange={(e) => setDraft({ ...draft, portraitUrl: e.target.value })}
              placeholder="Leave blank for monogram crest"
              className="codex-input w-full px-3 py-1.5 text-sm"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--muted)]">Presets:</span>
              {PORTRAIT_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setDraft({ ...draft, portraitUrl: p.url })}
                  className="text-[var(--primary)] hover:underline"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDraft({ ...draft, portraitUrl: '' })}
                className="text-[var(--muted)] hover:text-[var(--text)]"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Character Name</span>
            <input
              required
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Species</span>
            <input
              type="text"
              value={draft.species}
              onChange={(e) => setDraft({ ...draft, species: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Class</span>
            <input
              type="text"
              value={draft.className}
              onChange={(e) => setDraft({ ...draft, className: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Subclass</span>
            <input
              type="text"
              value={draft.subclass}
              onChange={(e) => setDraft({ ...draft, subclass: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Background</span>
            <input
              type="text"
              value={draft.background}
              onChange={(e) => setDraft({ ...draft, background: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Alignment</span>
            <input
              type="text"
              value={draft.alignment}
              onChange={(e) => setDraft({ ...draft, alignment: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Level (1–20)</span>
            <input
              type="number"
              min={1}
              max={20}
              value={draft.level}
              onChange={(e) => {
                const lvl = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                setDraft({
                  ...draft,
                  level: lvl,
                  hitDice: { ...draft.hitDice, max: lvl, current: Math.min(draft.hitDice.current, lvl) },
                });
              }}
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Max HP</span>
            <input
              type="number"
              min={1}
              value={draft.hp.max}
              onChange={(e) => {
                const max = Math.max(1, Number(e.target.value) || 1);
                setDraft({ ...draft, hp: { ...draft.hp, max, current: Math.min(draft.hp.current, max) } });
              }}
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Hit Die</span>
            <select
              value={draft.hitDice.die}
              onChange={(e) =>
                setDraft({ ...draft, hitDice: { ...draft.hitDice, die: Number(e.target.value) } })
              }
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1"
            >
              {[6, 8, 10, 12].map((d) => (
                <option key={d} value={d}>
                  d{d}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Base Speed (ft)</span>
            <input
              type="number"
              min={0}
              step={5}
              value={draft.baseSpeed}
              onChange={(e) => setDraft({ ...draft, baseSpeed: Math.max(0, Number(e.target.value) || 0) })}
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">XP</span>
            <input
              type="number"
              min={0}
              value={draft.xp}
              onChange={(e) => setDraft({ ...draft, xp: Math.max(0, Number(e.target.value) || 0) })}
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Init Bonus</span>
            <input
              type="number"
              value={draft.initiativeBonus}
              onChange={(e) => setDraft({ ...draft, initiativeBonus: Number(e.target.value) || 0 })}
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Attune Limit</span>
            <input
              type="number"
              min={0}
              max={10}
              value={draft.attunementLimit}
              onChange={(e) =>
                setDraft({ ...draft, attunementLimit: Math.max(0, Number(e.target.value) || 0) })
              }
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">AC Shield</span>
            <input
              type="number"
              value={draft.ac.shield}
              onChange={(e) =>
                setDraft({ ...draft, ac: { ...draft.ac, shield: Number(e.target.value) || 0 } })
              }
              className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Senses</span>
            <input
              type="text"
              value={draft.senses}
              onChange={(e) => setDraft({ ...draft, senses: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Languages</span>
            <input
              type="text"
              value={draft.languages}
              onChange={(e) => setDraft({ ...draft, languages: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[var(--muted)]">Armor, Weapon &amp; Tool Proficiencies</span>
            <input
              type="text"
              value={draft.proficiencies}
              onChange={(e) => setDraft({ ...draft, proficiencies: e.target.value })}
              className="codex-input w-full px-3 py-2 text-sm mt-1"
            />
          </label>
        </div>
      </form>
    </Modal>
  );
}
