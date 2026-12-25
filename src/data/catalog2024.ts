import type {
  AbilityKey,
  CompendiumEntry,
  FeatureActionType,
  RechargeType,
  SkillKey,
} from '../types/dnd';
import type { CasterTier } from '../engine/multiclass';

export interface CatalogResourceTemplate {
  name: string;
  /** Either a fixed max or computed from character/class level. */
  maxForLevel: (classLevel: number, totalLevel: number) => number;
  recharge: RechargeType;
  shortRestRecovery?: number;
  notes?: string;
}

export interface CatalogFeature {
  name: string;
  level: number;
  actionType: FeatureActionType;
  description: string;
  isChoice?: 'subclass' | 'asi' | 'epic-boon' | 'fighting-style' | 'invocation' | 'skill' | 'expertise' | 'metamagic' | 'other';
  resourceTemplate?: CatalogResourceTemplate;
}

export interface MulticlassProficiencies {
  armor: string;
  weapons: string;
  tools: string;
  skillCount: number;
  skillChoices: SkillKey[] | 'any';
}

export interface ClassCatalogEntry {
  name: string;
  summary: string;
  hitDie: number;
  primaryAbilities: string;
  saves: [AbilityKey, AbilityKey];
  skillCount: number;
  skillChoices: SkillKey[] | 'any';
  armorTraining: string;
  weaponTraining: string;
  toolTraining: string;
  casterTier: CasterTier;
  spellcastingAbility?: AbilityKey;
  suggestedSubclasses: string[];
  multiclass: MulticlassProficiencies;
  features: CatalogFeature[];
}

export interface SpeciesLineageOption {
  name: string;
  summary: string;
  speedOverride?: number;
  sensesOverride?: string;
}

export interface SpeciesTrait {
  name: string;
  level: number;
  actionType: FeatureActionType;
  description: string;
}

export interface SpeciesCatalogEntry {
  name: string;
  summary: string;
  creatureType: string;
  sizeOptions: ('Small' | 'Medium')[];
  baseSpeed: number;
  senses: string;
  lineages?: SpeciesLineageOption[];
  traits: SpeciesTrait[];
}

export interface BackgroundCatalogEntry {
  name: string;
  abilities: [AbilityKey, AbilityKey, AbilityKey];
  skills: [SkillKey, SkillKey];
  tool: string;
  originFeat: string;
  originFeatSummary: string;
  summary: string;
}

const asi = (level: number): CatalogFeature => ({
  name: 'Ability Score Improvement',
  level,
  actionType: 'Passive',
  description: 'Increase one ability score by 2, two scores by 1, or take a General Feat you qualify for.',
  isChoice: 'asi',
});

const subclassFeature = (name: string): CatalogFeature => ({
  name,
  level: 3,
  actionType: 'Passive',
  description: 'Choose your subclass specialization at level 3 (2024 PHB standard).',
  isChoice: 'subclass',
});

const epicBoon: CatalogFeature = {
  name: 'Epic Boon',
  level: 19,
  actionType: 'Passive',
  description: 'Gain an Epic Boon feat or another feat of your choice.',
  isChoice: 'epic-boon',
};

export const CLASS_CATALOG_2024: ClassCatalogEntry[] = [
  {
    name: 'Barbarian',
    summary: 'Fierce warrior channeling primal Rage for damage resistance, bonus damage, and reckless strikes.',
    hitDie: 12,
    primaryAbilities: 'STR',
    saves: ['str', 'con'],
    skillCount: 2,
    skillChoices: ['animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'],
    armorTraining: 'Light & Medium Armor, Shields',
    weaponTraining: 'Simple & Martial Weapons',
    toolTraining: 'None',
    casterTier: 'none',
    suggestedSubclasses: ['Berserker', 'Wild Heart', 'World Tree', 'Zealot'],
    multiclass: {
      armor: 'Shields',
      weapons: 'Simple & Martial Weapons',
      tools: 'None',
      skillCount: 0,
      skillChoices: [],
    },
    features: [
      {
        name: 'Rage',
        level: 1,
        actionType: 'Bonus',
        description: 'Enter Rage for Resistance to Bludgeoning/Piercing/Slashing, bonus melee STR damage, and Advantage on STR checks and saves.',
        resourceTemplate: {
          name: 'Rage',
          maxForLevel: (l) => (l >= 17 ? 6 : l >= 12 ? 5 : l >= 6 ? 4 : l >= 3 ? 3 : 2),
          recharge: 'Short',
          shortRestRecovery: 1,
          notes: 'Regain 1 use on Short Rest; all on Long Rest.',
        },
      },
      { name: 'Unarmored Defense', level: 1, actionType: 'Passive', description: 'While not wearing armor, AC equals 10 + DEX mod + CON mod (Shields allowed).' },
      { name: 'Weapon Mastery', level: 1, actionType: 'Passive', description: 'Use Weapon Mastery properties of chosen melee weapons (2 at L1, 3 at L4, 4 at L10).' },
      { name: 'Danger Sense', level: 2, actionType: 'Passive', description: 'Advantage on DEX saving throws unless Incapacitated.' },
      { name: 'Reckless Attack', level: 2, actionType: 'Special', description: 'Gain Advantage on STR melee attacks this turn; attacks against you have Advantage until next turn.' },
      subclassFeature('Barbarian Subclass'),
      { name: 'Primal Knowledge', level: 3, actionType: 'Passive', description: 'Gain proficiency in an extra Barbarian skill; use STR for key skill checks while raging.', isChoice: 'skill' },
      asi(4),
      { name: 'Extra Attack', level: 5, actionType: 'Passive', description: 'Attack twice whenever you take the Attack action.' },
      { name: 'Fast Movement', level: 5, actionType: 'Passive', description: '+10 ft Speed while not wearing Heavy armor.' },
      { name: 'Feral Instinct', level: 7, actionType: 'Passive', description: 'Gain Advantage on Initiative rolls.' },
      { name: 'Instinctive Pounce', level: 7, actionType: 'Bonus', description: 'Move up to half your Speed when entering Rage.' },
      asi(8),
      { name: 'Brutal Strike', level: 9, actionType: 'Special', description: 'Forgo Advantage on a Reckless Attack to add +1d10 damage and apply a tactical rider (2d10 at L17).' },
      { name: 'Relentless Rage', level: 11, actionType: 'Special', description: 'Drop to HP equal to twice your Barbarian level instead of 0 HP with a CON save (DC 10, +5 per reuse).' },
      asi(12),
      { name: 'Persistent Rage', level: 15, actionType: 'Passive', description: 'Regain all expended Rages when rolling Initiative (once/Long Rest); Rage lasts 10 minutes.' },
      asi(16),
      { name: 'Indomitable Might', level: 18, actionType: 'Passive', description: 'Replace a STR check or save total lower than your STR score with your STR score.' },
      epicBoon,
      { name: 'Primal Champion', level: 20, actionType: 'Passive', description: 'Increase STR and CON scores by 4 (max 25).' },
    ],
  },
  {
    name: 'Bard',
    summary: 'Inspiring spellcaster combining Bardic Inspiration, Jack of All Trades, Expertise, and versatile magic.',
    hitDie: 8,
    primaryAbilities: 'CHA',
    saves: ['dex', 'cha'],
    skillCount: 3,
    skillChoices: 'any',
    armorTraining: 'Light Armor',
    weaponTraining: 'Simple Weapons',
    toolTraining: 'Three Musical Instruments',
    casterTier: 'full',
    spellcastingAbility: 'cha',
    suggestedSubclasses: ['Dance', 'Glamour', 'Lore', 'Valor'],
    multiclass: {
      armor: 'Light Armor',
      weapons: 'None',
      tools: 'One Musical Instrument',
      skillCount: 1,
      skillChoices: 'any',
    },
    features: [
      {
        name: 'Bardic Inspiration',
        level: 1,
        actionType: 'Bonus',
        description: 'Inspire an ally within 60 ft with a d6 die (d8 L5, d10 L10, d12 L15) for D20 Tests.',
        resourceTemplate: {
          name: 'Bardic Inspiration',
          maxForLevel: () => 3,
          recharge: 'Long',
          notes: 'Max equals CHA mod (min 1). Recharges on Short Rest starting at L5 (Font of Inspiration).',
        },
      },
      { name: 'Spellcasting', level: 1, actionType: 'Action', description: 'Prepare and cast Arcane spells using Charisma.' },
      { name: 'Expertise', level: 2, actionType: 'Passive', description: 'Double proficiency bonus for 2 proficient skills (2 more at L9).', isChoice: 'expertise' },
      { name: 'Jack of All Trades', level: 2, actionType: 'Passive', description: 'Add half your Proficiency Bonus to ability checks without proficiency.' },
      subclassFeature('Bard Subclass'),
      asi(4),
      { name: 'Font of Inspiration', level: 5, actionType: 'Passive', description: 'Regain Bardic Inspiration on Short Rest or by expending a spell slot.' },
      { name: 'Countercharm', level: 7, actionType: 'Reaction', description: 'Grant Advantage on saves against Charmed or Frightened within 30 ft.' },
      asi(8),
      asi(12),
      asi(16),
      { name: 'Superior Inspiration', level: 18, actionType: 'Passive', description: 'Regain Bardic Inspiration up to 2 uses when rolling Initiative.' },
      epicBoon,
      { name: 'Words of Creation', level: 20, actionType: 'Passive', description: 'Always have Power Word Heal and Power Word Kill prepared; can target a second creature.' },
    ],
  },
  {
    name: 'Cleric',
    summary: 'Divine spellcaster channeling sacred power for healing, Turn Undead, armor versatility, and Divine Intervention.',
    hitDie: 8,
    primaryAbilities: 'WIS',
    saves: ['wis', 'cha'],
    skillCount: 2,
    skillChoices: ['history', 'insight', 'medicine', 'persuasion', 'religion'],
    armorTraining: 'Light & Medium Armor, Shields',
    weaponTraining: 'Simple Weapons',
    toolTraining: 'None',
    casterTier: 'full',
    spellcastingAbility: 'wis',
    suggestedSubclasses: ['Life', 'Light', 'Trickery', 'War'],
    multiclass: {
      armor: 'Light Armor, Shields',
      weapons: 'None',
      tools: 'None',
      skillCount: 0,
      skillChoices: [],
    },
    features: [
      { name: 'Spellcasting', level: 1, actionType: 'Action', description: 'Prepare and cast Divine spells using Wisdom.' },
      { name: 'Divine Order', level: 1, actionType: 'Passive', description: 'Choose Protector (Heavy armor & Martial weapons) or Thaumaturge (+1 cantrip & WIS bonus to Arcana/Religion).', isChoice: 'other' },
      {
        name: 'Channel Divinity',
        level: 2,
        actionType: 'Action',
        description: 'Fuel Divine Spark (heal/damage) and Turn Undead.',
        resourceTemplate: {
          name: 'Channel Divinity',
          maxForLevel: (l) => (l >= 18 ? 4 : l >= 6 ? 3 : 2),
          recharge: 'Short',
          shortRestRecovery: 1,
          notes: 'Regain 1 use on Short Rest; all on Long Rest.',
        },
      },
      subclassFeature('Cleric Subclass'),
      asi(4),
      { name: 'Sear Undead', level: 5, actionType: 'Passive', description: 'Undead failing Turn Undead take Radiant damage equal to PB d8s.' },
      { name: 'Blessed Strikes', level: 7, actionType: 'Passive', description: 'Choose Divine Strike (+1d8 weapon damage) or Potent Spellcasting (+WIS to cantrips).', isChoice: 'other' },
      asi(8),
      { name: 'Divine Intervention', level: 10, actionType: 'Action', description: 'Once/Long Rest cast any level 5 or lower Cleric spell without expending a slot or material components.' },
      asi(12),
      asi(16),
      epicBoon,
      { name: 'Greater Divine Intervention', level: 20, actionType: 'Action', description: 'Divine Intervention can cast Wish (on a 2d4 Long Rest cooldown).' },
    ],
  },
  {
    name: 'Druid',
    summary: 'Primal spellcaster commanding nature magic and transforming via Wild Shape.',
    hitDie: 8,
    primaryAbilities: 'WIS',
    saves: ['int', 'wis'],
    skillCount: 2,
    skillChoices: ['animalHandling', 'arcana', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'],
    armorTraining: 'Light Armor, Shields',
    weaponTraining: 'Simple Weapons',
    toolTraining: 'Herbalism Kit',
    casterTier: 'full',
    spellcastingAbility: 'wis',
    suggestedSubclasses: ['Land', 'Moon', 'Sea', 'Stars'],
    multiclass: {
      armor: 'Light Armor, Shields',
      weapons: 'None',
      tools: 'None',
      skillCount: 0,
      skillChoices: [],
    },
    features: [
      { name: 'Druidic', level: 1, actionType: 'Passive', description: 'Speak the secret language of Druids; always have Speak with Animals prepared.' },
      { name: 'Primal Order', level: 1, actionType: 'Passive', description: 'Choose Magician (+1 cantrip & WIS bonus to Arcana/Nature) or Warden (Medium armor & Martial weapons).', isChoice: 'other' },
      { name: 'Spellcasting', level: 1, actionType: 'Action', description: 'Prepare and cast Primal spells using Wisdom.' },
      {
        name: 'Wild Shape',
        level: 2,
        actionType: 'Bonus',
        description: 'Transform into a known Beast form, gaining Temp HP equal to Druid level.',
        resourceTemplate: {
          name: 'Wild Shape',
          maxForLevel: (l) => (l >= 17 ? 4 : l >= 6 ? 3 : 2),
          recharge: 'Short',
          shortRestRecovery: 1,
          notes: 'Regain 1 use on Short Rest; all on Long Rest.',
        },
      },
      { name: 'Wild Companion', level: 2, actionType: 'Action', description: 'Expend a Wild Shape use to cast Find Familiar as a Fey.' },
      subclassFeature('Druid Subclass'),
      asi(4),
      { name: 'Wild Resurgence', level: 5, actionType: 'Special', description: 'Convert a spell slot to a Wild Shape use, or spend a Wild Shape use for a level 1 slot (once/Long Rest).' },
      { name: 'Elemental Fury', level: 7, actionType: 'Passive', description: 'Choose Potent Spellcasting (+WIS to cantrips) or Primal Strike (+1d8 elemental weapon damage).', isChoice: 'other' },
      asi(8),
      asi(12),
      asi(16),
      { name: 'Beast Spells', level: 18, actionType: 'Passive', description: 'Cast Druid spells while in Wild Shape.' },
      epicBoon,
      { name: 'Archdruid', level: 20, actionType: 'Passive', description: 'Evergreen Wild Shape (regain a use on Initiative), Nature Magician, and slowed aging.' },
    ],
  },
  {
    name: 'Fighter',
    summary: 'Master of arms with Second Wind, Action Surge, Weapon Mastery, Fighting Styles, and unmatched Extra Attacks.',
    hitDie: 10,
    primaryAbilities: 'STR or DEX',
    saves: ['str', 'con'],
    skillCount: 2,
    skillChoices: ['acrobatics', 'animalHandling', 'athletics', 'history', 'insight', 'intimidation', 'perception', 'persuasion', 'survival'],
    armorTraining: 'Light, Medium & Heavy Armor, Shields',
    weaponTraining: 'Simple & Martial Weapons',
    toolTraining: 'None',
    casterTier: 'none',
    suggestedSubclasses: ['Battle Master', 'Champion', 'Eldritch Knight', 'Psi Warrior'],
    multiclass: {
      armor: 'Light & Medium Armor, Shields',
      weapons: 'Simple & Martial Weapons',
      tools: 'None',
      skillCount: 0,
      skillChoices: [],
    },
    features: [
      { name: 'Fighting Style', level: 1, actionType: 'Passive', description: 'Gain a Fighting Style feat (e.g., Archery, Defense, Dueling, Great Weapon Fighting, Protection, Two-Weapon Fighting).', isChoice: 'fighting-style' },
      {
        name: 'Second Wind',
        level: 1,
        actionType: 'Bonus',
        description: 'Regain 1d10 + Fighter level HP (also fuels Tactical Mind at L2 and Tactical Shift at L5).',
        resourceTemplate: {
          name: 'Second Wind',
          maxForLevel: (l) => (l >= 10 ? 4 : l >= 4 ? 3 : 2),
          recharge: 'Short',
          shortRestRecovery: 1,
          notes: 'Regain 1 use on Short Rest; all on Long Rest.',
        },
      },
      { name: 'Weapon Mastery', level: 1, actionType: 'Passive', description: 'Use mastery properties of 3 weapon kinds (4 at L4, 5 at L10, 6 at L16).' },
      {
        name: 'Action Surge',
        level: 2,
        actionType: 'Special',
        description: 'Take one extra action on your turn (except the Magic action).',
        resourceTemplate: {
          name: 'Action Surge',
          maxForLevel: (l) => (l >= 17 ? 2 : 1),
          recharge: 'Short',
          notes: 'Recharges on Short or Long Rest.',
        },
      },
      { name: 'Tactical Mind', level: 2, actionType: 'Special', description: 'Expend a Second Wind use to add 1d10 to a failed ability check (not consumed if still failed).' },
      subclassFeature('Fighter Subclass'),
      asi(4),
      { name: 'Extra Attack', level: 5, actionType: 'Passive', description: 'Attack twice per Attack action (3× at L11, 4× at L20).' },
      { name: 'Tactical Shift', level: 5, actionType: 'Bonus', description: 'Move up to half your Speed without provoking Opportunity Attacks when using Second Wind.' },
      asi(6),
      asi(8),
      {
        name: 'Indomitable',
        level: 9,
        actionType: 'Special',
        description: 'Reroll a failed saving throw adding your Fighter level.',
        resourceTemplate: {
          name: 'Indomitable',
          maxForLevel: (l) => (l >= 17 ? 3 : l >= 13 ? 2 : 1),
          recharge: 'Long',
        },
      },
      { name: 'Tactical Master', level: 9, actionType: 'Passive', description: 'Replace a weapon’s mastery property with Push, Sap, or Slow on a hit.' },
      { name: 'Two Extra Attacks', level: 11, actionType: 'Passive', description: 'Make three attacks whenever you take the Attack action.' },
      asi(12),
      { name: 'Studied Attacks', level: 13, actionType: 'Passive', description: 'Missing an attack grants Advantage on your next attack against that creature.' },
      asi(14),
      asi(16),
      epicBoon,
      { name: 'Three Extra Attacks', level: 20, actionType: 'Passive', description: 'Make four attacks whenever you take the Attack action.' },
    ],
  },
  {
    name: 'Monk',
    summary: 'Disciplined martial artist wielding Martial Arts, Focus Points, Deflect Attacks, and breathtaking mobility.',
    hitDie: 8,
    primaryAbilities: 'DEX & WIS',
    saves: ['str', 'dex'],
    skillCount: 2,
    skillChoices: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'],
    armorTraining: 'None',
    weaponTraining: 'Simple Weapons & Light Martial Weapons',
    toolTraining: 'One Artisan’s Tool or Musical Instrument',
    casterTier: 'none',
    suggestedSubclasses: ['Mercy', 'Shadow', 'Elements', 'Open Hand'],
    multiclass: {
      armor: 'None',
      weapons: 'Simple Weapons & Light Martial Weapons',
      tools: 'None',
      skillCount: 0,
      skillChoices: [],
    },
    features: [
      { name: 'Martial Arts', level: 1, actionType: 'Bonus', description: 'Use DEX for Unarmed/Monk weapons, bonus Unarmed Strike, and scaling die (d6 L1, d8 L5, d10 L11, d12 L17).' },
      { name: 'Unarmored Defense', level: 1, actionType: 'Passive', description: 'While unarmored and without a Shield, AC equals 10 + DEX mod + WIS mod.' },
      {
        name: 'Monk’s Focus',
        level: 2,
        actionType: 'Special',
        description: 'Spend Focus Points for Flurry of Blows, Patient Defense, or Step of the Wind.',
        resourceTemplate: {
          name: 'Focus Points',
          maxForLevel: (l) => Math.max(2, l),
          recharge: 'Short',
          notes: 'Equals Monk level; recharges on Short or Long Rest.',
        },
      },
      { name: 'Unarmored Movement', level: 2, actionType: 'Passive', description: '+10 ft Speed while unarmored (scales to +30 ft at L18).' },
      { name: 'Uncanny Metabolism', level: 2, actionType: 'Special', description: 'Once/Long Rest when rolling Initiative, regain all Focus Points and heal 1d[MA]+Monk level.' },
      subclassFeature('Monk Subclass'),
      { name: 'Deflect Attacks', level: 3, actionType: 'Reaction', description: 'Reduce Bludgeoning/Piercing/Slashing hit damage by 1d10 + DEX mod + Monk level; redirect if reduced to 0.' },
      asi(4),
      { name: 'Slow Fall', level: 4, actionType: 'Reaction', description: 'Reduce falling damage by 5 × Monk level.' },
      { name: 'Extra Attack', level: 5, actionType: 'Passive', description: 'Attack twice per Attack action.' },
      { name: 'Stunning Strike', level: 5, actionType: 'Special', description: 'Once/turn spend 1 Focus Point on a hit to force a CON save or Stun target.' },
      { name: 'Empowered Strikes', level: 6, actionType: 'Passive', description: 'Unarmed Strikes can deal Force damage instead of Bludgeoning.' },
      { name: 'Evasion', level: 7, actionType: 'Passive', description: 'Take no damage on successful DEX saves for half, and half on failures.' },
      asi(8),
      { name: 'Acrobatic Movement', level: 9, actionType: 'Passive', description: 'Move across vertical surfaces and liquids without falling during your turn.' },
      { name: 'Heightened Focus', level: 10, actionType: 'Passive', description: 'Upgrades Flurry (3 strikes), Patient Defense (Temp HP), and Step of the Wind (bring an ally).' },
      { name: 'Self-Restoration', level: 10, actionType: 'Bonus', description: 'End Charmed, Frightened, or Poisoned on yourself.' },
      asi(12),
      { name: 'Deflect Energy', level: 13, actionType: 'Passive', description: 'Deflect Attacks works against any damage type.' },
      { name: 'Disciplined Survivor', level: 14, actionType: 'Passive', description: 'Proficiency in all saving throws; spend 1 Focus Point to reroll a failed save.' },
      asi(16),
      { name: 'Superior Defense', level: 18, actionType: 'Special', description: 'Spend 3 Focus Points for Resistance to all damage except Force for 1 minute.' },
      epicBoon,
      { name: 'Body and Mind', level: 20, actionType: 'Passive', description: 'Increase DEX and WIS scores by 4 (max 25).' },
    ],
  },
  {
    name: 'Paladin',
    summary: 'Oath-bound holy warrior uniting martial prowess, Lay on Hands, Divine Smite, and protective Auras.',
    hitDie: 10,
    primaryAbilities: 'STR & CHA',
    saves: ['wis', 'cha'],
    skillCount: 2,
    skillChoices: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'],
    armorTraining: 'Light, Medium & Heavy Armor, Shields',
    weaponTraining: 'Simple & Martial Weapons',
    toolTraining: 'None',
    casterTier: 'half',
    spellcastingAbility: 'cha',
    suggestedSubclasses: ['Devotion', 'Glory', 'Ancients', 'Vengeance'],
    multiclass: {
      armor: 'Light & Medium Armor, Shields',
      weapons: 'Simple & Martial Weapons',
      tools: 'None',
      skillCount: 0,
      skillChoices: [],
    },
    features: [
      {
        name: 'Lay on Hands',
        level: 1,
        actionType: 'Bonus',
        description: 'Pool of healing equal to 5 × Paladin level; spend 5 points to remove Poisoned.',
        resourceTemplate: {
          name: 'Lay on Hands',
          maxForLevel: (l) => l * 5,
          recharge: 'Long',
        },
      },
      { name: 'Spellcasting', level: 1, actionType: 'Action', description: 'Prepare and cast Divine spells using Charisma (half-caster, rounds up in 2024).' },
      { name: 'Weapon Mastery', level: 1, actionType: 'Passive', description: 'Use mastery properties of 2 kinds of weapons.' },
      { name: 'Fighting Style', level: 2, actionType: 'Passive', description: 'Choose a Fighting Style feat or Blessed Warrior cantrips.', isChoice: 'fighting-style' },
      { name: 'Paladin’s Smite', level: 2, actionType: 'Bonus', description: 'Always have Divine Smite prepared; cast it once per Long Rest without a spell slot.' },
      subclassFeature('Paladin Subclass'),
      {
        name: 'Channel Divinity',
        level: 3,
        actionType: 'Action',
        description: 'Fuel Divine Sense and your Sacred Oath options.',
        resourceTemplate: {
          name: 'Channel Divinity',
          maxForLevel: (l) => (l >= 11 ? 3 : 2),
          recharge: 'Short',
          shortRestRecovery: 1,
          notes: 'Regain 1 use on Short Rest; all on Long Rest.',
        },
      },
      asi(4),
      { name: 'Extra Attack', level: 5, actionType: 'Passive', description: 'Attack twice per Attack action.' },
      { name: 'Faithful Steed', level: 5, actionType: 'Action', description: 'Always have Find Steed prepared; cast once per Long Rest without a slot.' },
      { name: 'Aura of Protection', level: 6, actionType: 'Passive', description: 'You and allies within 10 ft (30 ft at L18) add your CHA mod to saving throws.' },
      asi(8),
      { name: 'Abjure Foes', level: 9, actionType: 'Action', description: 'Spend Channel Divinity to frighten and limit foes within 60 ft.' },
      { name: 'Aura of Courage', level: 10, actionType: 'Passive', description: 'You and allies in your Aura cannot be Frightened.' },
      { name: 'Radiant Strikes', level: 11, actionType: 'Passive', description: 'Melee weapon and Unarmed Strikes deal +1d8 Radiant damage.' },
      asi(12),
      { name: 'Restoring Touch', level: 14, actionType: 'Bonus', description: 'Spend 5 Lay on Hands points to remove Blinded, Charmed, Deafened, Frightened, Paralyzed, or Stunned.' },
      asi(16),
      epicBoon,
    ],
  },
  {
    name: 'Ranger',
    summary: 'Wilderness stalker combining Hunter’s Mark, Weapon Mastery, Expertise, and primal half-casting.',
    hitDie: 10,
    primaryAbilities: 'DEX & WIS',
    saves: ['str', 'dex'],
    skillCount: 3,
    skillChoices: ['animalHandling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'],
    armorTraining: 'Light & Medium Armor, Shields',
    weaponTraining: 'Simple & Martial Weapons',
    toolTraining: 'None',
    casterTier: 'half',
    spellcastingAbility: 'wis',
    suggestedSubclasses: ['Beast Master', 'Fey Wanderer', 'Gloom Stalker', 'Hunter'],
    multiclass: {
      armor: 'Light & Medium Armor, Shields',
      weapons: 'Simple & Martial Weapons',
      tools: 'None',
      skillCount: 1,
      skillChoices: ['animalHandling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'],
    },
    features: [
      {
        name: 'Favored Enemy',
        level: 1,
        actionType: 'Bonus',
        description: 'Always have Hunter’s Mark prepared; free casts scale with Ranger level.',
        resourceTemplate: {
          name: 'Free Hunter’s Mark',
          maxForLevel: (l) => (l >= 17 ? 6 : l >= 13 ? 5 : l >= 9 ? 4 : l >= 5 ? 3 : 2),
          recharge: 'Long',
        },
      },
      { name: 'Spellcasting', level: 1, actionType: 'Action', description: 'Prepare and cast Primal spells using Wisdom (half-caster, rounds up in 2024).' },
      { name: 'Weapon Mastery', level: 1, actionType: 'Passive', description: 'Use mastery properties of 2 kinds of weapons.' },
      { name: 'Deft Explorer', level: 2, actionType: 'Passive', description: 'Gain Expertise in 1 skill and learn 2 languages.', isChoice: 'expertise' },
      { name: 'Fighting Style', level: 2, actionType: 'Passive', description: 'Choose a Fighting Style feat or Druidic Warrior cantrips.', isChoice: 'fighting-style' },
      subclassFeature('Ranger Subclass'),
      asi(4),
      { name: 'Extra Attack', level: 5, actionType: 'Passive', description: 'Attack twice per Attack action.' },
      { name: 'Roving', level: 6, actionType: 'Passive', description: '+10 ft Speed plus Climb and Swim speeds equal to your Speed (no Heavy armor).' },
      asi(8),
      { name: 'Expertise', level: 9, actionType: 'Passive', description: 'Gain Expertise in 2 more proficient skills.', isChoice: 'expertise' },
      { name: 'Tireless', level: 10, actionType: 'Action', description: 'Gain 1d8 + WIS Temp HP (WIS×/Long Rest) and reduce Exhaustion by 1 on Short Rest.' },
      asi(12),
      { name: 'Relentless Hunter', level: 13, actionType: 'Passive', description: 'Damage cannot break your Concentration on Hunter’s Mark.' },
      { name: 'Nature’s Veil', level: 14, actionType: 'Bonus', description: 'Turn Invisible until the end of your next turn (WIS×/Long Rest).' },
      asi(16),
      { name: 'Precise Hunter', level: 17, actionType: 'Passive', description: 'Advantage on attack rolls against the target of your Hunter’s Mark.' },
      { name: 'Feral Senses', level: 18, actionType: 'Passive', description: 'Gain Blindsight with a range of 30 ft.' },
      epicBoon,
      { name: 'Foe Slayer', level: 20, actionType: 'Passive', description: 'Hunter’s Mark damage die becomes d10 instead of d6.' },
    ],
  },
  {
    name: 'Rogue',
    summary: 'Cunning specialist excelling at Expertise, Sneak Attack, Cunning Action, and tactical Cunning Strikes.',
    hitDie: 8,
    primaryAbilities: 'DEX',
    saves: ['dex', 'int'],
    skillCount: 4,
    skillChoices: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'performance', 'persuasion', 'sleightOfHand', 'stealth'],
    armorTraining: 'Light Armor',
    weaponTraining: 'Simple Weapons, Finesse/Light Martial Weapons',
    toolTraining: 'Thieves’ Tools',
    casterTier: 'none',
    suggestedSubclasses: ['Arcane Trickster', 'Assassin', 'Soulknife', 'Thief'],
    multiclass: {
      armor: 'Light Armor',
      weapons: 'None',
      tools: 'Thieves’ Tools',
      skillCount: 1,
      skillChoices: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'performance', 'persuasion', 'sleightOfHand', 'stealth'],
    },
    features: [
      { name: 'Expertise', level: 1, actionType: 'Passive', description: 'Double proficiency bonus for 2 proficient skills or Thieves’ Tools (2 more at L6).', isChoice: 'expertise' },
      { name: 'Sneak Attack', level: 1, actionType: 'Special', description: 'Once/turn deal extra d6s with a Finesse or Ranged weapon when you have Advantage or an adjacent ally (ceil(Lvl/2) d6).' },
      { name: 'Thieves’ Cant', level: 1, actionType: 'Passive', description: 'Know Thieves’ Cant and one additional language.' },
      { name: 'Weapon Mastery', level: 1, actionType: 'Passive', description: 'Use mastery properties of 2 kinds of weapons.' },
      { name: 'Cunning Action', level: 2, actionType: 'Bonus', description: 'Take the Dash, Disengage, or Hide action as a Bonus Action.' },
      subclassFeature('Rogue Subclass'),
      { name: 'Steady Aim', level: 3, actionType: 'Bonus', description: 'If you have not moved this turn, set Speed to 0 to gain Advantage on your next attack roll.' },
      asi(4),
      { name: 'Cunning Strike', level: 5, actionType: 'Special', description: 'Trade Sneak Attack d6s for Poison, Trip, or Withdraw riders.' },
      { name: 'Uncanny Dodge', level: 5, actionType: 'Reaction', description: 'Halve an attacker’s hit damage when you can see the attacker.' },
      { name: 'Evasion', level: 7, actionType: 'Passive', description: 'No damage on successful DEX saves for half; half damage on failure.' },
      { name: 'Reliable Talent', level: 7, actionType: 'Passive', description: 'Treat any d20 roll of 9 or lower on a proficient skill or tool check as a 10.' },
      asi(8),
      asi(10),
      { name: 'Improved Cunning Strike', level: 11, actionType: 'Passive', description: 'Apply up to two Cunning Strike effects per Sneak Attack.' },
      asi(12),
      { name: 'Devious Strikes', level: 14, actionType: 'Special', description: 'Unlock Daze, Knock Out, and Obscure Cunning Strike options.' },
      { name: 'Slippery Mind', level: 15, actionType: 'Passive', description: 'Gain proficiency in Wisdom and Charisma saving throws.' },
      asi(16),
      { name: 'Elusive', level: 18, actionType: 'Passive', description: 'No attack roll has Advantage against you unless you are Incapacitated.' },
      epicBoon,
      { name: 'Stroke of Luck', level: 20, actionType: 'Special', description: 'Turn a failed D20 Test into a 20 once per Short or Long Rest.' },
    ],
  },
  {
    name: 'Sorcerer',
    summary: 'Innate arcane caster bending spells through Innate Sorcery, Sorcery Points, and Metamagic.',
    hitDie: 6,
    primaryAbilities: 'CHA',
    saves: ['con', 'cha'],
    skillCount: 2,
    skillChoices: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'],
    armorTraining: 'None',
    weaponTraining: 'Simple Weapons',
    toolTraining: 'None',
    casterTier: 'full',
    spellcastingAbility: 'cha',
    suggestedSubclasses: ['Aberrant', 'Clockwork', 'Draconic', 'Wild Magic'],
    multiclass: {
      armor: 'None',
      weapons: 'None',
      tools: 'None',
      skillCount: 0,
      skillChoices: [],
    },
    features: [
      {
        name: 'Innate Sorcery',
        level: 1,
        actionType: 'Bonus',
        description: 'For 1 minute, +1 to Sorcerer spell save DC and Advantage on Sorcerer spell attack rolls.',
        resourceTemplate: {
          name: 'Innate Sorcery',
          maxForLevel: () => 2,
          recharge: 'Long',
        },
      },
      { name: 'Spellcasting', level: 1, actionType: 'Action', description: 'Prepare and cast Arcane spells using Charisma.' },
      {
        name: 'Font of Magic',
        level: 2,
        actionType: 'Bonus',
        description: 'Convert between Sorcery Points and spell slots.',
        resourceTemplate: {
          name: 'Sorcery Points',
          maxForLevel: (l) => Math.max(2, l),
          recharge: 'Long',
        },
      },
      { name: 'Metamagic', level: 2, actionType: 'Special', description: 'Choose 2 Metamagic options (more at L10 and L17) to reshape spells.', isChoice: 'metamagic' },
      subclassFeature('Sorcerer Subclass'),
      asi(4),
      { name: 'Sorcerous Restoration', level: 5, actionType: 'Special', description: 'Once/Long Rest recover up to half your Sorcerer level in Sorcery Points on a Short Rest.' },
      { name: 'Sorcery Incarnate', level: 7, actionType: 'Bonus', description: 'Spend 2 Sorcery Points to activate Innate Sorcery and apply 2 Metamagic options to one spell.' },
      asi(8),
      asi(12),
      asi(16),
      epicBoon,
      { name: 'Arcane Apotheosis', level: 20, actionType: 'Passive', description: 'While Innate Sorcery is active, use 1 Metamagic option per turn for free.' },
    ],
  },
  {
    name: 'Warlock',
    summary: 'Pact-magic caster wielding Short-Rest rechargeable slots, customizable Eldritch Invocations, and Magical Cunning.',
    hitDie: 8,
    primaryAbilities: 'CHA',
    saves: ['wis', 'cha'],
    skillCount: 2,
    skillChoices: ['arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'],
    armorTraining: 'Light Armor',
    weaponTraining: 'Simple Weapons',
    toolTraining: 'None',
    casterTier: 'pact',
    spellcastingAbility: 'cha',
    suggestedSubclasses: ['Archfey', 'Celestial', 'Fiend', 'Great Old One'],
    multiclass: {
      armor: 'Light Armor',
      weapons: 'Simple Weapons',
      tools: 'None',
      skillCount: 0,
      skillChoices: [],
    },
    features: [
      { name: 'Eldritch Invocations', level: 1, actionType: 'Passive', description: 'Gain 1 Invocation at L1 (3 at L2, scaling to 10 at L18), including Pact Boons.', isChoice: 'invocation' },
      { name: 'Pact Magic', level: 1, actionType: 'Action', description: 'Cast Warlock spells with Pact slots that all recharge on a Short or Long Rest.' },
      {
        name: 'Magical Cunning',
        level: 2,
        actionType: 'Special',
        description: '1-minute rite once/Long Rest to regain up to half your max Pact Magic slots (rounded up).',
        resourceTemplate: {
          name: 'Magical Cunning',
          maxForLevel: () => 1,
          recharge: 'Long',
        },
      },
      subclassFeature('Warlock Subclass'),
      asi(4),
      asi(8),
      { name: 'Contact Patron', level: 9, actionType: 'Action', description: 'Always have Contact Other Plane prepared; cast free once/Long Rest to contact your patron.' },
      { name: 'Mystic Arcanum (6th)', level: 11, actionType: 'Action', description: 'Choose one 6th-level Warlock spell usable once per Long Rest.' },
      asi(12),
      { name: 'Mystic Arcanum (7th)', level: 13, actionType: 'Action', description: 'Choose one 7th-level Warlock spell usable once per Long Rest.' },
      { name: 'Mystic Arcanum (8th)', level: 15, actionType: 'Action', description: 'Choose one 8th-level Warlock spell usable once per Long Rest.' },
      asi(16),
      { name: 'Mystic Arcanum (9th)', level: 17, actionType: 'Action', description: 'Choose one 9th-level Warlock spell usable once per Long Rest.' },
      epicBoon,
      { name: 'Eldritch Master', level: 20, actionType: 'Special', description: 'Magical Cunning now restores all expended Pact Magic slots.' },
    ],
  },
  {
    name: 'Wizard',
    summary: 'Erudite spellbook mage commanding the broadest arcane list, Ritual Adept, Arcane Recovery, and Spell Mastery.',
    hitDie: 6,
    primaryAbilities: 'INT',
    saves: ['int', 'wis'],
    skillCount: 2,
    skillChoices: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'religion'],
    armorTraining: 'None',
    weaponTraining: 'Simple Weapons',
    toolTraining: 'None',
    casterTier: 'full',
    spellcastingAbility: 'int',
    suggestedSubclasses: ['Abjurer', 'Diviner', 'Evoker', 'Illusionist'],
    multiclass: {
      armor: 'None',
      weapons: 'None',
      tools: 'None',
      skillCount: 0,
      skillChoices: [],
    },
    features: [
      {
        name: 'Arcane Recovery',
        level: 1,
        actionType: 'Special',
        description: 'Once/Long Rest after a Short Rest, recover spell slots totaling up to half your Wizard level (rounded up).',
        resourceTemplate: {
          name: 'Arcane Recovery',
          maxForLevel: () => 1,
          recharge: 'Long',
        },
      },
      { name: 'Ritual Adept', level: 1, actionType: 'Special', description: 'Cast any Ritual-tagged spell in your spellbook as a Ritual without preparing it.' },
      { name: 'Spellcasting', level: 1, actionType: 'Action', description: 'Prepare and cast Arcane spells from your spellbook using Intelligence.' },
      { name: 'Scholar', level: 2, actionType: 'Passive', description: 'Gain Expertise in one proficient skill among Arcana, History, Investigation, Medicine, Nature, or Religion.', isChoice: 'expertise' },
      subclassFeature('Wizard Subclass'),
      asi(4),
      { name: 'Memorize Spell', level: 5, actionType: 'Special', description: 'On a Short Rest, swap one prepared spell for another from your spellbook.' },
      asi(8),
      asi(12),
      asi(16),
      { name: 'Spell Mastery', level: 18, actionType: 'Action', description: 'Choose one level 1 and one level 2 Wizard spell to cast at will.' },
      epicBoon,
      { name: 'Signature Spells', level: 20, actionType: 'Action', description: 'Always prepare two level 3 spells; cast each once per Short/Long Rest without a slot.' },
    ],
  },
];

export const SPECIES_CATALOG_2024: SpeciesCatalogEntry[] = [
  {
    name: 'Aasimar',
    summary: 'Celestial-touched mortals with Healing Hands, radiant/necrotic resistance, and a level 3 transformation.',
    creatureType: 'Humanoid',
    sizeOptions: ['Medium', 'Small'],
    baseSpeed: 30,
    senses: 'Darkvision 60 ft',
    traits: [
      { name: 'Celestial Resistance', level: 1, actionType: 'Passive', description: 'Resistance to Necrotic and Radiant damage.' },
      { name: 'Healing Hands', level: 1, actionType: 'Action', description: 'Once/Long Rest heal a creature for (PB)d4 HP.' },
      { name: 'Light Bearer', level: 1, actionType: 'Action', description: 'Know the Light cantrip (CHA).' },
      { name: 'Celestial Revelation', level: 3, actionType: 'Bonus', description: 'Once/Long Rest transform for 1 minute (Heavenly Wings, Inner Radiance, or Necrotic Shroud).' },
    ],
  },
  {
    name: 'Dragonborn',
    summary: 'Draconic kin wielding a scaling elemental Breath Weapon, matching resistance, and level 5 spectral flight.',
    creatureType: 'Humanoid',
    sizeOptions: ['Medium'],
    baseSpeed: 30,
    senses: 'Darkvision 60 ft',
    lineages: [
      { name: 'Black (Acid)', summary: 'Acid Breath Weapon and Acid resistance.' },
      { name: 'Blue (Lightning)', summary: 'Lightning Breath Weapon and Lightning resistance.' },
      { name: 'Brass (Fire)', summary: 'Fire Breath Weapon and Fire resistance.' },
      { name: 'Bronze (Lightning)', summary: 'Lightning Breath Weapon and Lightning resistance.' },
      { name: 'Copper (Acid)', summary: 'Acid Breath Weapon and Acid resistance.' },
      { name: 'Gold (Fire)', summary: 'Fire Breath Weapon and Fire resistance.' },
      { name: 'Green (Poison)', summary: 'Poison Breath Weapon and Poison resistance.' },
      { name: 'Red (Fire)', summary: 'Fire Breath Weapon and Fire resistance.' },
      { name: 'Silver (Cold)', summary: 'Cold Breath Weapon and Cold resistance.' },
      { name: 'White (Cold)', summary: 'Cold Breath Weapon and Cold resistance.' },
    ],
    traits: [
      { name: 'Breath Weapon', level: 1, actionType: 'Action', description: 'Replace an attack with a 15-ft cone or 30-ft line (1d10+ scaling, PB×/Long Rest).' },
      { name: 'Draconic Resistance', level: 1, actionType: 'Passive', description: 'Resistance to your Draconic Ancestry damage type.' },
      { name: 'Draconic Flight', level: 5, actionType: 'Bonus', description: 'Once/Long Rest sprout spectral wings (Fly Speed = Walking Speed) for 10 minutes.' },
    ],
  },
  {
    name: 'Dwarf',
    summary: 'Resilient subterranean folk with extra HP per level, poison resistance, and Stonecunning tremorsense.',
    creatureType: 'Humanoid',
    sizeOptions: ['Medium'],
    baseSpeed: 30,
    senses: 'Darkvision 120 ft',
    traits: [
      { name: 'Dwarven Resilience', level: 1, actionType: 'Passive', description: 'Resistance to Poison damage and Advantage on saves against Poisoned.' },
      { name: 'Dwarven Toughness', level: 1, actionType: 'Passive', description: 'Your Hit Point maximum increases by +1 per character level.' },
      { name: 'Stonecunning', level: 1, actionType: 'Bonus', description: 'Gain Tremorsense 60 ft on stone surfaces for 10 minutes (PB×/Long Rest).' },
    ],
  },
  {
    name: 'Elf',
    summary: 'Fey-blooded grace with Trance, Fey Ancestry, Keen Senses, and Drow/High/Wood Elf lineage magic.',
    creatureType: 'Humanoid',
    sizeOptions: ['Medium'],
    baseSpeed: 30,
    senses: 'Darkvision 60 ft',
    lineages: [
      { name: 'High Elf', summary: 'Prestidigitation (swappable), Detect Magic at L3, Misty Step at L5.' },
      { name: 'Wood Elf', summary: '35 ft Speed, Druidcraft, Longstrider at L3, Pass without Trace at L5.', speedOverride: 35 },
      { name: 'Drow', summary: '120 ft Darkvision, Dancing Lights, Faerie Fire at L3, Darkness at L5.', sensesOverride: 'Darkvision 120 ft' },
    ],
    traits: [
      { name: 'Fey Ancestry', level: 1, actionType: 'Passive', description: 'Advantage on saving throws against Charmed.' },
      { name: 'Keen Senses', level: 1, actionType: 'Passive', description: 'Proficiency in Insight, Perception, or Survival.' },
      { name: 'Trance', level: 1, actionType: 'Passive', description: 'Magic cannot put you to sleep; finish a Long Rest in 4 hours of meditation.' },
      { name: 'Elven Lineage', level: 1, actionType: 'Passive', description: 'Cantrip at L1 and free lineage spells unlocked at L3 and L5.' },
    ],
  },
  {
    name: 'Gnome',
    summary: 'Inventive Small folk protected by Gnomish Cunning and Forest or Rock Gnome cantrip craft.',
    creatureType: 'Humanoid',
    sizeOptions: ['Small'],
    baseSpeed: 30,
    senses: 'Darkvision 60 ft',
    lineages: [
      { name: 'Forest Gnome', summary: 'Minor Illusion and Speak with Animals prepared (PB×/Long Rest free).' },
      { name: 'Rock Gnome', summary: 'Mending, Prestidigitation, and clockwork tinkering devices.' },
    ],
    traits: [
      { name: 'Gnomish Cunning', level: 1, actionType: 'Passive', description: 'Advantage on Intelligence, Wisdom, and Charisma saving throws.' },
      { name: 'Gnomish Lineage', level: 1, actionType: 'Passive', description: 'Innate cantrips and lineage utility based on Forest or Rock heritage.' },
    ],
  },
  {
    name: 'Goliath',
    summary: 'Towering giant-kin boasting 35 ft speed, Powerful Build, Giant Ancestry boons, and level 5 Large Form.',
    creatureType: 'Humanoid',
    sizeOptions: ['Medium'],
    baseSpeed: 35,
    senses: 'Passive Perception 10',
    lineages: [
      { name: 'Cloud’s Jaunt (Cloud)', summary: 'Bonus Action 30 ft teleport (PB×/Long Rest).' },
      { name: 'Fire’s Burn (Fire)', summary: '+1d10 Fire damage on a hit (PB×/Long Rest).' },
      { name: 'Frost’s Chill (Frost)', summary: '+1d6 Cold damage and -10 ft Speed on a hit (PB×/Long Rest).' },
      { name: 'Hill’s Tumble (Hill)', summary: 'Knock Large or smaller target Prone on a hit (PB×/Long Rest).' },
      { name: 'Stone’s Endurance (Stone)', summary: 'Reaction reduce damage by 1d12 + CON mod (PB×/Long Rest).' },
      { name: 'Storm’s Thunder (Storm)', summary: 'Reaction deal 1d8 Thunder damage to attacker within 60 ft (PB×/Long Rest).' },
    ],
    traits: [
      { name: 'Giant Ancestry', level: 1, actionType: 'Special', description: 'Supernatural boon tied to your chosen giant lineage (PB×/Long Rest).' },
      { name: 'Powerful Build', level: 1, actionType: 'Passive', description: 'Advantage on saves vs Grappled; count as one size larger for carrying capacity.' },
      { name: 'Large Form', level: 5, actionType: 'Bonus', description: 'Once/Long Rest grow to Large for 10 minutes (+10 ft Speed, Advantage on STR checks).' },
    ],
  },
  {
    name: 'Halfling',
    summary: 'Brave, nimble Small folk blessed with Luck (reroll natural 1s) and effortless stealth behind allies.',
    creatureType: 'Humanoid',
    sizeOptions: ['Small'],
    baseSpeed: 30,
    senses: 'Passive Perception 10',
    traits: [
      { name: 'Brave', level: 1, actionType: 'Passive', description: 'Advantage on saving throws against Frightened.' },
      { name: 'Halfling Nimbleness', level: 1, actionType: 'Passive', description: 'Move through spaces of creatures larger than you.' },
      { name: 'Luck', level: 1, actionType: 'Passive', description: 'Reroll any natural 1 on a D20 Test (must use the new roll).' },
      { name: 'Naturally Stealthy', level: 1, actionType: 'Passive', description: 'Take the Hide action when obscured by a creature at least one size larger.' },
    ],
  },
  {
    name: 'Human',
    summary: 'Adaptable wanderers gaining daily Heroic Inspiration, an extra skill, and a bonus Origin Feat.',
    creatureType: 'Humanoid',
    sizeOptions: ['Medium', 'Small'],
    baseSpeed: 30,
    senses: 'Passive Perception 10',
    traits: [
      { name: 'Resourceful', level: 1, actionType: 'Passive', description: 'Gain Heroic Inspiration whenever you finish a Long Rest.' },
      { name: 'Skillful', level: 1, actionType: 'Passive', description: 'Gain proficiency in one additional skill of your choice.' },
      { name: 'Versatile', level: 1, actionType: 'Passive', description: 'Gain one Origin Feat of your choice.' },
    ],
  },
  {
    name: 'Orc',
    summary: 'Unstoppable warriors combining Bonus Action Adrenaline Rush dashes with Relentless Endurance.',
    creatureType: 'Humanoid',
    sizeOptions: ['Medium'],
    baseSpeed: 30,
    senses: 'Darkvision 120 ft',
    traits: [
      { name: 'Adrenaline Rush', level: 1, actionType: 'Bonus', description: 'Take the Dash action and gain Temp HP equal to PB (PB×/Short or Long Rest).' },
      { name: 'Relentless Endurance', level: 1, actionType: 'Special', description: 'Once/Long Rest drop to 1 HP instead of 0 HP when not killed outright.' },
    ],
  },
  {
    name: 'Tiefling',
    summary: 'Lower-plane descendants bearing Fiendish Legacy resistances and innate scaling spells.',
    creatureType: 'Humanoid',
    sizeOptions: ['Medium', 'Small'],
    baseSpeed: 30,
    senses: 'Darkvision 60 ft',
    lineages: [
      { name: 'Abyssal', summary: 'Poison resistance; Poison Spray, Ray of Sickness (L3), Hold Person (L5).' },
      { name: 'Chthonic', summary: 'Necrotic resistance; Chill Touch, False Life (L3), Ray of Enfeeblement (L5).' },
      { name: 'Infernal', summary: 'Fire resistance; Fire Bolt, Hellish Rebuke (L3), Darkness (L5).' },
    ],
    traits: [
      { name: 'Fiendish Legacy', level: 1, actionType: 'Passive', description: 'Resistance and scaling spells unlocked at levels 1, 3, and 5.' },
      { name: 'Otherworldly Presence', level: 1, actionType: 'Action', description: 'Know the Thaumaturgy cantrip.' },
    ],
  },
];

export const BACKGROUND_CATALOG_2024: BackgroundCatalogEntry[] = [
  { name: 'Acolyte', abilities: ['int', 'wis', 'cha'], skills: ['insight', 'religion'], tool: 'Calligrapher’s Supplies', originFeat: 'Magic Initiate (Cleric)', originFeatSummary: 'Learn 2 Cleric cantrips and 1 level 1 spell (free cast/Long Rest).', summary: 'Devoted to temple service and sacred lore.' },
  { name: 'Artisan', abilities: ['str', 'dex', 'int'], skills: ['investigation', 'persuasion'], tool: 'Artisan’s Tools', originFeat: 'Crafter', originFeatSummary: 'Gain 3 tool proficiencies, 20% purchase discount, and fast crafting.', summary: 'Guild-trained craftsperson and trader.' },
  { name: 'Charlatan', abilities: ['dex', 'con', 'cha'], skills: ['deception', 'sleightOfHand'], tool: 'Forgery Kit', originFeat: 'Skilled', originFeatSummary: 'Gain proficiency in 3 skills or tools of your choice.', summary: 'Quick-witted schemer and master of false fronts.' },
  { name: 'Criminal', abilities: ['dex', 'con', 'int'], skills: ['sleightOfHand', 'stealth'], tool: 'Thieves’ Tools', originFeat: 'Alert', originFeatSummary: 'Add PB to Initiative and swap Initiative with a willing ally.', summary: 'Shadow operator hardened by street craft.' },
  { name: 'Entertainer', abilities: ['str', 'dex', 'cha'], skills: ['acrobatics', 'performance'], tool: 'Musical Instrument', originFeat: 'Musician', originFeatSummary: 'Grant Heroic Inspiration to allies after a Short or Long Rest.', summary: 'Stage performer practiced at moving crowds.' },
  { name: 'Farmer', abilities: ['str', 'con', 'wis'], skills: ['animalHandling', 'nature'], tool: 'Carpenter’s Tools', originFeat: 'Tough', originFeatSummary: 'HP maximum increases by +2 per character level.', summary: 'Hardy tiller forged by sun, soil, and seasons.' },
  { name: 'Guard', abilities: ['str', 'int', 'wis'], skills: ['athletics', 'perception'], tool: 'Gaming Set', originFeat: 'Alert', originFeatSummary: 'Add PB to Initiative and swap Initiative with a willing ally.', summary: 'Watchful sentinel sworn to gate and ward.' },
  { name: 'Guide', abilities: ['dex', 'con', 'wis'], skills: ['stealth', 'survival'], tool: 'Cartographer’s Tools', originFeat: 'Magic Initiate (Druid)', originFeatSummary: 'Learn 2 Druid cantrips and 1 level 1 spell (free cast/Long Rest).', summary: 'Tracker versed in wild trails and safe camps.' },
  { name: 'Hermit', abilities: ['con', 'wis', 'cha'], skills: ['medicine', 'religion'], tool: 'Herbalism Kit', originFeat: 'Healer', originFeatSummary: 'Spend Healer’s Kit uses to heal and reroll 1s on healing dice.', summary: 'Quiet seeker shaped by solitude and contemplation.' },
  { name: 'Merchant', abilities: ['con', 'int', 'cha'], skills: ['animalHandling', 'persuasion'], tool: 'Navigator’s Tools', originFeat: 'Lucky', originFeatSummary: 'Spend Luck Points (equal to PB/Long Rest) for Advantage or foe Disadvantage.', summary: 'Caravan broker fluent in risk and coin.' },
  { name: 'Noble', abilities: ['str', 'int', 'cha'], skills: ['history', 'persuasion'], tool: 'Gaming Set', originFeat: 'Skilled', originFeatSummary: 'Gain proficiency in 3 skills or tools of your choice.', summary: 'Scion schooled in courtly duty and lineage.' },
  { name: 'Sage', abilities: ['con', 'int', 'wis'], skills: ['arcana', 'history'], tool: 'Calligrapher’s Supplies', originFeat: 'Magic Initiate (Wizard)', originFeatSummary: 'Learn 2 Wizard cantrips and 1 level 1 spell (free cast/Long Rest).', summary: 'Researcher steeped in archives and arcane theory.' },
  { name: 'Sailor', abilities: ['str', 'dex', 'wis'], skills: ['acrobatics', 'perception'], tool: 'Navigator’s Tools', originFeat: 'Tavern Brawler', originFeatSummary: 'Enhanced Unarmed Strikes (1d4 + STR), reroll 1s, Push on hit.', summary: 'Voyager tempered by rigging, salt, and squalls.' },
  { name: 'Scribe', abilities: ['dex', 'int', 'wis'], skills: ['investigation', 'perception'], tool: 'Calligrapher’s Supplies', originFeat: 'Skilled', originFeatSummary: 'Gain proficiency in 3 skills or tools of your choice.', summary: 'Copyist and archivist with an eye for detail.' },
  { name: 'Soldier', abilities: ['str', 'dex', 'con'], skills: ['athletics', 'intimidation'], tool: 'Gaming Set', originFeat: 'Savage Attacker', originFeatSummary: 'Once/turn roll weapon damage dice twice and use either result.', summary: 'Veteran drilled in shield lines and hard marches.' },
  { name: 'Wayfarer', abilities: ['dex', 'wis', 'cha'], skills: ['insight', 'stealth'], tool: 'Thieves’ Tools', originFeat: 'Lucky', originFeatSummary: 'Spend Luck Points (equal to PB/Long Rest) for Advantage or foe Disadvantage.', summary: 'Drifter surviving on wit, fortune, and keen eyes.' },
];

export function lookupClassCatalog(name: string): ClassCatalogEntry | undefined {
  const norm = name.trim().toLowerCase();
  return CLASS_CATALOG_2024.find((c) => c.name.toLowerCase() === norm);
}

export function lookupSpeciesCatalog(name: string): SpeciesCatalogEntry | undefined {
  const norm = name.trim().toLowerCase();
  return SPECIES_CATALOG_2024.find((s) => s.name.toLowerCase() === norm);
}

export function lookupBackgroundCatalog(name: string): BackgroundCatalogEntry | undefined {
  const norm = name.trim().toLowerCase();
  return BACKGROUND_CATALOG_2024.find((b) => b.name.toLowerCase() === norm);
}

const ABILITY_UPPER: Record<AbilityKey, string> = {
  str: 'STR',
  dex: 'DEX',
  con: 'CON',
  int: 'INT',
  wis: 'WIS',
  cha: 'CHA',
};

/** Derives Library Compendium entries directly from the 2024 SSOT catalog. */
export function buildCompendiumEntriesFromCatalog(): CompendiumEntry[] {
  const classes: CompendiumEntry[] = CLASS_CATALOG_2024.map((c) => ({
    id: `comp-class-${c.name.toLowerCase()}`,
    name: c.name,
    category: 'Classes',
    subtitle: `d${c.hitDie} Hit Die · ${ABILITY_UPPER[c.saves[0]]} & ${ABILITY_UPPER[c.saves[1]]} Saves`,
    summary: c.summary,
    source: 'PHB 2024',
    stats: {
      'Hit Die': `d${c.hitDie}`,
      Primary: c.primaryAbilities,
      Saves: `${ABILITY_UPPER[c.saves[0]]}, ${ABILITY_UPPER[c.saves[1]]}`,
      Skills: `Choose ${c.skillCount}`,
      Subclasses: c.suggestedSubclasses.join(', '),
    },
    featureData: c.features[0]
      ? {
          name: c.features[0].name,
          source: `${c.name} ${c.features[0].level}`,
          actionType: c.features[0].actionType,
          description: c.features[0].description,
        }
      : undefined,
  }));

  const species: CompendiumEntry[] = SPECIES_CATALOG_2024.map((s) => ({
    id: `comp-species-${s.name.toLowerCase()}`,
    name: s.name,
    category: 'Species',
    subtitle: `${s.sizeOptions.join(' / ')} · ${s.baseSpeed} ft Speed`,
    summary: s.summary,
    source: 'PHB 2024',
    stats: {
      Size: s.sizeOptions.join(' or '),
      Speed: `${s.baseSpeed} ft`,
      Senses: s.senses,
      ...(s.lineages ? { Lineages: `${s.lineages.length} options` } : {}),
    },
    featureData: s.traits[0]
      ? {
          name: s.traits[0].name,
          source: s.name,
          actionType: s.traits[0].actionType,
          description: s.traits[0].description,
        }
      : undefined,
  }));

  const backgrounds: CompendiumEntry[] = BACKGROUND_CATALOG_2024.map((b) => ({
    id: `comp-bg-${b.name.toLowerCase()}`,
    name: b.name,
    category: 'Backgrounds',
    subtitle: `${b.abilities.map((a) => ABILITY_UPPER[a]).join(' / ')} · ${b.originFeat}`,
    summary: b.summary,
    source: 'PHB 2024',
    stats: {
      'Ability Scores': b.abilities.map((a) => ABILITY_UPPER[a]).join(', '),
      Skills: b.skills.join(', '),
      Tool: b.tool,
      'Origin Feat': b.originFeat,
    },
    featureData: {
      name: b.originFeat,
      source: `Origin Feat (${b.name})`,
      actionType: 'Passive',
      description: b.originFeatSummary,
    },
  }));

  return [...classes, ...species, ...backgrounds];
}
