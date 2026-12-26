import type { ContainerWeightRule, InventoryContainer } from '../types/dnd';
import { defaultIdGenerator, type IdGenerator } from '../engine/ports';

export interface ContainerWeightRuleOption {
  value: ContainerWeightRule;
  label: string;
  shortLabel: string;
  description: string;
}

export const CONTAINER_WEIGHT_RULES: ContainerWeightRuleOption[] = [
  {
    value: 'normal',
    label: 'Normal',
    shortLabel: 'Normal',
    description: 'Bag weight and everything inside count toward carrying capacity.',
  },
  {
    value: 'weightless-contents',
    label: 'Weightless Contents',
    shortLabel: 'Extradimensional',
    description: 'Only the bag’s own weight counts (e.g., Bag of Holding). Interior capacity still tracks raw weight.',
  },
  {
    value: 'stored',
    label: 'Stored / Not Carried',
    shortLabel: 'Stored',
    description: 'Excluded from carrying capacity (e.g., Chest at camp, Mount Saddlebags, or dropped).',
  },
];

export interface ContainerPreset {
  id: string;
  name: string;
  weight: number;
  capacity: number;
  weightRule: ContainerWeightRule;
  notes: string;
}

export const CONTAINER_PRESETS_2024: ContainerPreset[] = [
  {
    id: 'preset-backpack',
    name: 'Backpack',
    weight: 5,
    capacity: 30,
    weightRule: 'normal',
    notes: 'Holds up to 1 cubic foot / 30 lb of gear.',
  },
  {
    id: 'preset-pouch',
    name: 'Pouch',
    weight: 1,
    capacity: 6,
    weightRule: 'normal',
    notes: 'Belt pouch holding up to 1/5 cubic foot / 6 lb.',
  },
  {
    id: 'preset-sack',
    name: 'Sack',
    weight: 0.5,
    capacity: 30,
    weightRule: 'normal',
    notes: 'Simple cloth sack holding up to 1 cubic foot / 30 lb.',
  },
  {
    id: 'preset-bag-of-holding',
    name: 'Bag of Holding',
    weight: 15,
    capacity: 500,
    weightRule: 'weightless-contents',
    notes: 'Extradimensional space holding up to 500 lb / 64 cu ft while always weighing 15 lb.',
  },
  {
    id: 'preset-chest',
    name: 'Chest',
    weight: 25,
    capacity: 300,
    weightRule: 'stored',
    notes: 'Sturdy chest typically kept at camp, inn, or wagon (12 cu ft / 300 lb).',
  },
  {
    id: 'preset-mount-saddlebags',
    name: 'Mount Saddlebags',
    weight: 8,
    capacity: 30,
    weightRule: 'stored',
    notes: 'Carried by a mount instead of your character.',
  },
];

export function createContainerFromPreset(
  preset: ContainerPreset,
  parentId: string | null = null,
  idGenerator: IdGenerator = defaultIdGenerator
): InventoryContainer {
  return {
    id: idGenerator.next('bag'),
    name: preset.name,
    parentId,
    weight: preset.weight,
    capacity: preset.capacity,
    weightRule: preset.weightRule,
    collapsed: false,
    notes: preset.notes,
  };
}
