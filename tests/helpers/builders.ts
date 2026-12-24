import type {
  AbilityKey,
  AttackEntry,
  Character,
  Condition2024,
  InventoryItem,
  RechargeType,
  ResourceTracker,
  SkillKey,
  SkillLevel,
  SpellEntry,
} from '../../src/types/dnd';
import type { Clock, IdGenerator } from '../../src/engine/ports';
import { createEmptyCharacter } from '../../src/engine/rules';

export class CharacterBuilder {
  private readonly value: Character;

  constructor(deps?: { clock?: Clock; idGenerator?: IdGenerator }) {
    this.value = createEmptyCharacter(undefined, deps);
  }

  withId(id: string): this {
    this.value.id = id;
    return this;
  }

  withName(name: string): this {
    this.value.name = name;
    return this;
  }

  withLevel(level: number): this {
    this.value.level = level;
    return this;
  }

  withClass(className: string, subclass = '', level = this.value.level): this {
    this.value.className = className;
    this.value.subclass = subclass;
    this.value.level = level;
    return this;
  }

  withHp(current: number, max: number, temp = 0): this {
    this.value.hp = { current, max, temp };
    return this;
  }

  withHitDice(die: number, current: number, max: number): this {
    this.value.hitDice = { die, current, max };
    return this;
  }

  withAc(ac: Character['ac']): this {
    this.value.ac = { ...ac };
    return this;
  }

  withSpeed(baseSpeed: number): this {
    this.value.baseSpeed = baseSpeed;
    return this;
  }

  withExhaustion(exhaustion: number): this {
    this.value.exhaustion = exhaustion;
    return this;
  }

  withConditions(conditions: Condition2024[]): this {
    this.value.conditions = [...conditions];
    return this;
  }

  withDeathSaves(successes: number, failures: number): this {
    this.value.deathSaves = { successes, failures };
    return this;
  }

  withAbilities(abilities: Partial<Character['abilities']>): this {
    this.value.abilities = { ...this.value.abilities, ...abilities };
    return this;
  }

  withSaves(saves: Partial<Character['saves']>): this {
    this.value.saves = { ...this.value.saves, ...saves };
    return this;
  }

  withSkill(skill: SkillKey, level: SkillLevel): this {
    this.value.skills = { ...this.value.skills, [skill]: level };
    return this;
  }

  withResources(resources: ResourceTracker[]): this {
    this.value.resources = resources.map((r) => ({ ...r }));
    return this;
  }

  withSpellcastingAbility(ability: AbilityKey): this {
    this.value.spellcasting = { ...this.value.spellcasting, ability };
    return this;
  }

  withSlot(level: number, current: number, max: number): this {
    this.value.spellcasting = {
      ...this.value.spellcasting,
      slots: { ...this.value.spellcasting.slots, [level]: { current, max } },
    };
    return this;
  }

  withPactMagic(level: number, current: number, max: number): this {
    this.value.spellcasting = {
      ...this.value.spellcasting,
      pactMagic: { level, current, max },
    };
    return this;
  }

  withConcentrating(spellId: string | null): this {
    this.value.spellcasting = { ...this.value.spellcasting, concentratingSpellId: spellId };
    return this;
  }

  withSpells(spells: SpellEntry[]): this {
    this.value.spellcasting = { ...this.value.spellcasting, spells: spells.map((s) => ({ ...s })) };
    return this;
  }

  withAttacks(attacks: AttackEntry[]): this {
    this.value.attacks = attacks.map((a) => ({ ...a }));
    return this;
  }

  withInventory(items: InventoryItem[]): this {
    this.value.inventory = items.map((i) => ({ ...i }));
    return this;
  }

  build(): Character {
    return structuredClone(this.value);
  }
}

export function aCharacter(deps?: { clock?: Clock; idGenerator?: IdGenerator }): CharacterBuilder {
  return new CharacterBuilder(deps);
}

export function aResource(overrides?: Partial<ResourceTracker>): ResourceTracker {
  return {
    id: 'res-1',
    name: 'Feature Pool',
    current: 0,
    max: 1,
    recharge: 'Short' as RechargeType,
    ...overrides,
  };
}

export function anItem(overrides?: Partial<InventoryItem>): InventoryItem {
  return {
    id: 'item-1',
    name: 'Gear Item',
    category: 'Adventuring Gear',
    qty: 1,
    weight: 1,
    value: 10,
    equipped: false,
    requiresAttunement: false,
    attuned: false,
    ...overrides,
  };
}
