import fs from 'node:fs/promises';
import path from 'node:path';

const API_BASE = 'https://api.open5e.com/v2';
const DOC_KEY = 'srd-2024';

const SPELL_SCHOOLS = new Set([
  'Abjuration',
  'Conjuration',
  'Divination',
  'Enchantment',
  'Evocation',
  'Illusion',
  'Necromancy',
  'Transmutation',
]);

const MASTERIES = new Set([
  'Cleave',
  'Graze',
  'Nick',
  'Push',
  'Sap',
  'Slow',
  'Topple',
  'Vex',
]);

const SKILL_MAP = {
  acrobatics: 'acrobatics',
  animal_handling: 'animalHandling',
  'animal handling': 'animalHandling',
  arcana: 'arcana',
  athletics: 'athletics',
  deception: 'deception',
  history: 'history',
  insight: 'insight',
  intimidation: 'intimidation',
  investigation: 'investigation',
  medicine: 'medicine',
  nature: 'nature',
  perception: 'perception',
  performance: 'performance',
  persuasion: 'persuasion',
  religion: 'religion',
  sleight_of_hand: 'sleightOfHand',
  'sleight of hand': 'sleightOfHand',
  stealth: 'stealth',
  survival: 'survival',
};

const ABILITY_MAP = {
  strength: 'str',
  str: 'str',
  dexterity: 'dex',
  dex: 'dex',
  constitution: 'con',
  con: 'con',
  intelligence: 'int',
  int: 'int',
  wisdom: 'wis',
  wis: 'wis',
  charisma: 'cha',
  cha: 'cha',
};

async function fetchAll(endpoint) {
  const results = [];
  let url = `${API_BASE}/${endpoint}/?format=json&document__key=${DOC_KEY}&limit=200`;
  while (url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const json = await res.json();
    results.push(...(json.results ?? []));
    url = json.next;
  }
  return results;
}

function slug(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/^srd-2024_/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function titleCase(str) {
  if (!str) return '';
  return str
    .split(/[\s_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function trimSummary(text, maxLen = 220) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${lastSpace > 120 ? cut.slice(0, lastSpace) : cut}…`;
}

function formatCastingTime(raw, reactionCondition) {
  const low = String(raw || 'action').toLowerCase();
  if (low === 'action') return 'Action';
  if (low === 'bonus_action' || low === 'bonus action') return 'Bonus Action';
  if (low === 'reaction') {
    return reactionCondition ? `Reaction` : 'Reaction';
  }
  return titleCase(raw.replace(/_/g, ' '));
}

function formatComponents(s) {
  const parts = [];
  if (s.verbal) parts.push('V');
  if (s.somatic) parts.push('S');
  if (s.material) {
    parts.push(s.material_specified ? `M (${s.material_specified})` : 'M');
  }
  return parts.join(', ') || '—';
}

function formatCr(cr) {
  if (cr === null || cr === undefined) return '?';
  if (cr === 0.125) return '1/8';
  if (cr === 0.25) return '1/4';
  if (cr === 0.5) return '1/2';
  return String(cr);
}

function normalizeSize(raw) {
  const name = titleCase(raw || 'Medium');
  if (['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'].includes(name)) return name;
  return 'Medium';
}

function estimatePbFromCr(cr) {
  const num = Number(cr) || 0;
  if (num >= 29) return 9;
  if (num >= 25) return 8;
  if (num >= 21) return 7;
  if (num >= 17) return 6;
  if (num >= 13) return 5;
  if (num >= 9) return 4;
  if (num >= 5) return 3;
  return 2;
}

function abilityMod(score) {
  return Math.floor((score - 10) / 2);
}

function mapSpell(s) {
  const schoolRaw = s.school?.name || 'Evocation';
  const school = SPELL_SCHOOLS.has(schoolRaw) ? schoolRaw : 'Evocation';
  const castingTime = formatCastingTime(s.casting_time, s.reaction_condition);
  const levelLabel = s.level === 0 ? 'Cantrip' : `Level ${s.level}`;
  const tags = [levelLabel, school, castingTime];
  if (s.concentration) tags.push('Concentration');
  if (s.ritual) tags.push('Ritual');

  const saveAbility = ABILITY_MAP[String(s.saving_throw_ability || '').toLowerCase()] || '';
  const damageTypes = Array.isArray(s.damage_types) ? s.damage_types : [];
  const damageType = damageTypes.length > 0 ? titleCase(damageTypes[0]) : undefined;
  const fullDesc = [
    s.desc?.trim(),
    s.higher_level?.trim() ? `Using a Higher-Level Spell Slot: ${s.higher_level.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const spellData = {
    name: s.name,
    level: Number(s.level) || 0,
    school,
    castingTime,
    range: s.range_text || (s.range ? `${s.range} ft` : 'Self'),
    components: formatComponents(s),
    duration: titleCase(s.duration || 'Instantaneous').replace(/^Up To /, 'Up to '),
    concentration: Boolean(s.concentration),
    ritual: Boolean(s.ritual),
    prepared: false,
    description: fullDesc,
  };
  if (s.attack_roll) spellData.attackRoll = true;
  if (saveAbility) spellData.saveAbility = saveAbility;
  if (s.damage_roll) spellData.damageFormula = s.damage_roll;
  if (damageType) spellData.damageType = damageType;
  if (Array.isArray(s.classes) && s.classes.length > 0) {
    spellData.sourceClass = s.classes.map((c) => c.name).join(', ');
  }

  return {
    id: `srd-spell-${slug(s.key || s.name)}`,
    name: s.name,
    category: 'Spells',
    subtitle: tags.join(' · '),
    summary: trimSummary(s.desc),
    source: 'SRD 5.2',
    spellData,
  };
}

function mapItemCategory(rawCatName) {
  const low = String(rawCatName || '').toLowerCase();
  if (low.includes('weapon')) return 'Weapon';
  if (low.includes('shield')) return 'Shield';
  if (low.includes('armor')) return 'Armor';
  if (low.includes('potion') || low.includes('scroll') || low.includes('consumable')) return 'Consumable';
  if (low.includes('tool')) return 'Tool';
  if (low.includes('treasure') || low.includes('art') || low.includes('gem')) return 'Treasure';
  if (
    low.includes('magic') ||
    low.includes('ring') ||
    low.includes('rod') ||
    low.includes('staff') ||
    low.includes('wand') ||
    low.includes('wondrous')
  ) {
    return 'Magic Item';
  }
  return 'Adventuring Gear';
}

function mapWeapon(w) {
  const props = [];
  let mastery = 'None';
  for (const p of w.properties ?? []) {
    const propName = p.property?.name;
    if (!propName) continue;
    if (p.property?.type === 'Mastery' && MASTERIES.has(propName)) {
      mastery = propName;
    } else {
      props.push(p.detail ? `${propName} (${p.detail})` : propName);
    }
  }
  const dmgType = w.damage_type?.name || 'Bludgeoning';
  const isFinesse = props.some((p) => p.toLowerCase().includes('finesse'));
  const isRanged =
    w.range > 0 && !props.some((p) => p.toLowerCase().includes('thrown'));
  const rangeStr =
    w.range > 0
      ? w.long_range && w.long_range > w.range
        ? `${w.range}/${w.long_range} ft`
        : `${w.range} ft`
      : props.some((p) => p.toLowerCase().includes('reach'))
        ? '10 ft'
        : '5 ft';

  const tier = w.is_simple ? 'Simple' : 'Martial';
  const subtitleParts = [`Weapon`, tier, `${w.damage_dice || '1'} ${dmgType}`];
  if (mastery !== 'None') subtitleParts.push(mastery);

  const summary = [
    props.length ? props.join(', ') : tier,
    mastery !== 'None' ? `Mastery: ${mastery}.` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    id: `srd-weapon-${slug(w.key || w.name)}`,
    name: w.name,
    category: 'Items',
    subtitle: subtitleParts.join(' · '),
    summary: summary || `${tier} weapon dealing ${w.damage_dice || '1'} ${dmgType} damage.`,
    source: 'SRD 5.2',
    itemData: {
      name: w.name,
      category: 'Weapon',
      qty: 1,
      weight: 0,
      value: 0,
      equipped: false,
      requiresAttunement: false,
      attuned: false,
      notes: summary,
    },
    attackData: {
      name: w.name,
      ability: isRanged || isFinesse ? 'dex' : 'str',
      proficient: true,
      magicBonus: 0,
      damageDice: w.damage_dice || '1d4',
      damageType: dmgType,
      range: rangeStr,
      properties: props.join(', '),
      mastery,
    },
  };
}

function mapArmor(a) {
  const cat = titleCase(a.category || '');
  const isShield = cat.toLowerCase() === 'shield';
  const acText = a.ac_add_dexmod
    ? a.ac_cap_dexmod !== null && a.ac_cap_dexmod !== undefined
      ? `${a.ac_base} + DEX (max ${a.ac_cap_dexmod})`
      : `${a.ac_base} + DEX`
    : isShield
      ? `+${a.ac_base} AC`
      : `AC ${a.ac_base}`;
  const notes = [
    acText,
    a.strength_score_required ? `STR ${a.strength_score_required}` : '',
    a.grants_stealth_disadvantage ? 'Stealth Disadvantage' : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    id: `srd-armor-${slug(a.key || a.name)}`,
    name: a.name,
    category: 'Items',
    subtitle: `${isShield ? 'Shield' : `${cat} Armor`} · ${acText}`,
    summary: notes,
    source: 'SRD 5.2',
    itemData: {
      name: a.name,
      category: isShield ? 'Shield' : 'Armor',
      qty: 1,
      weight: 0,
      value: 0,
      equipped: false,
      requiresAttunement: false,
      attuned: false,
      notes,
    },
  };
}

function mapItem(item) {
  const cat = mapItemCategory(item.category?.name);
  const weight = Number(item.weight) || 0;
  const value = Number(item.cost) || 0;
  const parts = [cat];
  if (weight > 0) parts.push(`${weight} lb`);
  if (value > 0) parts.push(`${value} GP`);
  return {
    id: `srd-item-${slug(item.key || item.name)}`,
    name: item.name,
    category: 'Items',
    subtitle: parts.join(' · '),
    summary: trimSummary(item.desc || item.category?.name || item.name),
    source: 'SRD 5.2',
    itemData: {
      name: item.name,
      category: cat,
      qty: 1,
      weight,
      value,
      equipped: false,
      requiresAttunement: false,
      attuned: false,
      notes: item.desc ? item.desc.trim().slice(0, 600) : undefined,
    },
  };
}

function mapMagicItem(item) {
  const cat =
    item.category?.key === 'potion' || item.category?.key === 'scroll'
      ? 'Consumable'
      : 'Magic Item';
  const rarity = item.rarity?.name || 'Wondrous';
  const weight = Number(item.weight) || 0;
  const subtitleParts = [cat, rarity];
  if (item.requires_attunement) subtitleParts.push('Attunement');
  const notes = [
    item.attunement_detail ? `Attunement: ${item.attunement_detail}` : '',
    item.desc ? item.desc.trim() : '',
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 800);

  return {
    id: `srd-magic-${slug(item.key || item.name)}`,
    name: item.name,
    category: 'Items',
    subtitle: subtitleParts.join(' · '),
    summary: trimSummary(item.desc || `${rarity} ${cat.toLowerCase()}.`),
    source: 'SRD 5.2',
    itemData: {
      name: item.name,
      category: cat,
      qty: 1,
      weight,
      value: Number(item.cost) || 0,
      equipped: false,
      requiresAttunement: Boolean(item.requires_attunement),
      attuned: false,
      notes: notes || undefined,
    },
  };
}

function mapFeat(f) {
  const benefits = (f.benefits ?? [])
    .map((b) => String(b.desc || '').trim())
    .filter(Boolean)
    .join('\n\n');
  const desc = [f.desc?.trim(), benefits].filter(Boolean).join('\n\n');
  const subtitleParts = [`${f.type || 'General'} Feat`];
  if (f.prerequisite) subtitleParts.push(f.prerequisite);
  return {
    id: `srd-feat-${slug(f.key || f.name)}`,
    name: f.name,
    category: 'Feats',
    subtitle: subtitleParts.join(' · '),
    summary: trimSummary(desc || f.name),
    source: 'SRD 5.2',
    featureData: {
      name: f.name,
      source: subtitleParts[0],
      actionType: 'Passive',
      description: desc || f.name,
    },
  };
}

function mapClass(c) {
  const features = c.features ?? [];
  const featCount = features.length;
  const hitDie = c.hit_dice || '';
  const summaryParts = [];
  if (hitDie) summaryParts.push(`Hit Die ${hitDie}.`);
  if (featCount > 0) {
    const names = features.slice(0, 6).map((f) => f.name).join(', ');
    summaryParts.push(`Features (${featCount}): ${names}${featCount > 6 ? '…' : ''}`);
  }
  const fullDesc = features
    .slice(0, 8)
    .map((f) => `${f.name}: ${trimSummary(f.desc, 160)}`)
    .join('\n');

  return {
    id: `srd-class-${slug(c.key || c.name)}`,
    name: c.name,
    category: 'Classes',
    subtitle: c.subclass_of ? `Subclass · ${c.subclass_of.name}` : `Class${hitDie ? ` · ${hitDie}` : ''}`,
    summary: trimSummary(summaryParts.join(' ') || c.desc || c.name),
    source: 'SRD 5.2',
    featureData: fullDesc
      ? {
          name: c.name,
          source: 'SRD 5.2 Class',
          actionType: 'Passive',
          description: fullDesc,
        }
      : undefined,
  };
}

function mapSpecies(s) {
  const traits = (s.traits ?? []).filter((t) => t.name && t.desc);
  const summary = traits.map((t) => `${t.name}: ${trimSummary(t.desc, 80)}`).join(' · ');
  const fullDesc = traits.map((t) => `${t.name}: ${t.desc.trim()}`).join('\n');
  return {
    id: `srd-species-${slug(s.key || s.name)}`,
    name: s.name,
    category: 'Species',
    subtitle: s.is_subspecies ? 'Lineage / Subspecies' : 'Species',
    summary: trimSummary(summary || s.name),
    source: 'SRD 5.2',
    featureData: fullDesc
      ? {
          name: `${s.name} Traits`,
          source: s.name,
          actionType: 'Passive',
          description: fullDesc.slice(0, 1200),
        }
      : undefined,
  };
}

function mapBackground(b) {
  const benefits = b.benefits ?? [];
  const featBenefit = benefits.find((x) => x.type === 'feat');
  const summary = benefits.map((x) => `${x.name}: ${x.desc}`).join(' · ');
  return {
    id: `srd-bg-${slug(b.key || b.name)}`,
    name: b.name,
    category: 'Backgrounds',
    subtitle: featBenefit ? `Background · ${featBenefit.desc}` : 'Background',
    summary: trimSummary(summary || b.name),
    source: 'SRD 5.2',
    featureData: summary
      ? {
          name: b.name,
          source: 'Background',
          actionType: 'Passive',
          description: summary,
        }
      : undefined,
  };
}

function formatSpeed(sp) {
  if (!sp || typeof sp !== 'object') return '30 ft';
  const parts = [];
  if (sp.walk) parts.push(`${sp.walk} ft`);
  for (const mode of ['burrow', 'climb', 'fly', 'swim']) {
    if (sp[mode]) {
      const label = mode.charAt(0).toUpperCase() + mode.slice(1);
      parts.push(`${label} ${sp[mode]} ft${sp.hover && mode === 'fly' ? ' (hover)' : ''}`);
    }
  }
  return parts.join(', ') || '30 ft';
}

function formatSenses(c) {
  const parts = [];
  if (c.blindsight_range) parts.push(`Blindsight ${c.blindsight_range} ft`);
  if (c.darkvision_range) parts.push(`Darkvision ${c.darkvision_range} ft`);
  if (c.tremorsense_range) parts.push(`Tremorsense ${c.tremorsense_range} ft`);
  if (c.truesight_range) parts.push(`Truesight ${c.truesight_range} ft`);
  if (c.passive_perception != null) parts.push(`Passive Perception ${c.passive_perception}`);
  return parts.join(', ') || 'Passive Perception 10';
}

function inferActionKind(rawType, hasAttack) {
  if (hasAttack) return 'Attack';
  const t = String(rawType || '').toUpperCase();
  if (t.includes('BONUS')) return 'Bonus';
  if (t.includes('REACTION')) return 'Reaction';
  return 'Action';
}

function mapCreature(c) {
  const size = normalizeSize(c.size?.name);
  const typeName = c.type?.name || 'Creature';
  const crStr = formatCr(c.challenge_rating);
  const ac = Number(c.armor_class) || 10;
  const hp = Math.max(1, Number(c.hit_points) || 1);
  const speed = formatSpeed(c.speed);
  const pb = Number(c.proficiency_bonus) || estimatePbFromCr(c.challenge_rating);

  const ab = c.ability_scores ?? {};
  const abilities = {
    str: Number(ab.strength) || 10,
    dex: Number(ab.dexterity) || 10,
    con: Number(ab.constitution) || 10,
    int: Number(ab.intelligence) || 10,
    wis: Number(ab.wisdom) || 10,
    cha: Number(ab.charisma) || 10,
  };

  const savesRaw = c.saving_throws ?? {};
  const saves = {
    str: savesRaw.strength != null && savesRaw.strength > abilityMod(abilities.str),
    dex: savesRaw.dexterity != null && savesRaw.dexterity > abilityMod(abilities.dex),
    con: savesRaw.constitution != null && savesRaw.constitution > abilityMod(abilities.con),
    int: savesRaw.intelligence != null && savesRaw.intelligence > abilityMod(abilities.int),
    wis: savesRaw.wisdom != null && savesRaw.wisdom > abilityMod(abilities.wis),
    cha: savesRaw.charisma != null && savesRaw.charisma > abilityMod(abilities.cha),
  };

  const skills = {};
  for (const [k, bonus] of Object.entries(c.skill_bonuses ?? {})) {
    const key = SKILL_MAP[k.toLowerCase()];
    if (!key) continue;
    // Assume proficiency when bonus is listed (expertise if notably above mod + pb)
    skills[key] = typeof bonus === 'number' && bonus >= pb * 2 - 1 && pb >= 2 ? 'expertise' : 'proficient';
  }

  const monId = slug(c.key || c.name);
  const actions = (c.actions ?? [])
    .slice()
    .sort((a, b) => (a.order_in_statblock ?? 99) - (b.order_in_statblock ?? 99))
    .map((a, idx) => {
      const atk = Array.isArray(a.attacks) && a.attacks.length > 0 ? a.attacks[0] : null;
      const damageDice =
        atk?.damage_die_count && atk?.damage_die_type
          ? `${atk.damage_die_count}${String(atk.damage_die_type).toLowerCase()}`
          : undefined;
      const range = atk?.reach
        ? `${atk.reach} ft`
        : atk?.range
          ? atk.long_range && atk.long_range > atk.range
            ? `${atk.range}/${atk.long_range} ft`
            : `${atk.range} ft`
          : undefined;
      const action = {
        id: `srd-act-${monId}-${idx}`,
        name: a.legendary_action_cost ? `${a.name} (Legendary ${a.legendary_action_cost})` : a.name,
        kind: inferActionKind(a.action_type, Boolean(atk)),
        description: String(a.desc || '').trim(),
      };
      if (atk?.to_hit_mod != null) action.toHit = atk.to_hit_mod;
      if (damageDice) action.damageDice = damageDice;
      if (atk?.damage_bonus != null) action.damageBonus = atk.damage_bonus;
      if (atk?.damage_type?.name) action.damageType = atk.damage_type.name;
      if (range) action.range = range;
      return action;
    });

  const ri = c.resistances_and_immunities ?? {};
  const traitLines = [
    ri.damage_vulnerabilities_display ? `Vulnerabilities: ${ri.damage_vulnerabilities_display}` : '',
    ri.damage_resistances_display ? `Resistances: ${ri.damage_resistances_display}` : '',
    ri.damage_immunities_display ? `Immunities: ${ri.damage_immunities_display}` : '',
    ri.condition_immunities_display ? `Condition Immunities: ${ri.condition_immunities_display}` : '',
    ...(c.traits ?? []).map((t) => `${t.name}: ${String(t.desc || '').trim()}`),
  ].filter(Boolean);

  const traits = traitLines.join('\n');
  const firstAtk = actions.find((a) => a.kind === 'Attack');
  const summaryParts = [`Speed ${speed}`];
  if (firstAtk?.toHit != null && firstAtk.damageDice) {
    const bonus = firstAtk.damageBonus ? (firstAtk.damageBonus >= 0 ? `+${firstAtk.damageBonus}` : firstAtk.damageBonus) : '';
    summaryParts.push(`${firstAtk.name} (${firstAtk.toHit >= 0 ? '+' : ''}${firstAtk.toHit}, ${firstAtk.damageDice}${bonus} ${firstAtk.damageType ?? ''})`);
  }
  if (traits) summaryParts.push(trimSummary(traits.replace(/\n/g, ' · '), 120));

  return {
    id: `srd-mon-${monId}`,
    name: c.name,
    category: 'Monsters',
    subtitle: `${size} ${typeName} · CR ${crStr} · AC ${ac} · HP ${hp}`,
    summary: trimSummary(summaryParts.join(' · ')),
    source: 'SRD 5.2',
    stats: {
      'AC / HP': `${ac} / ${hp}${c.hit_dice ? ` (${c.hit_dice})` : ''}`,
      Speed: speed,
      'STR / DEX / CON': `${abilities.str} / ${abilities.dex} / ${abilities.con}`,
      'INT / WIS / CHA': `${abilities.int} / ${abilities.wis} / ${abilities.cha}`,
    },
    companionData: {
      name: c.name,
      kind: 'Companion',
      creatureType: `${size} ${typeName}`,
      size,
      ac,
      hp: { current: hp, max: hp, temp: 0 },
      speed,
      initiativeBonus: c.initiative_bonus ?? abilityMod(abilities.dex),
      proficiencyBonus: pb,
      abilities,
      saves,
      skills,
      senses: formatSenses(c),
      languages: c.languages?.as_string || '—',
      conditions: [],
      actions,
      traits,
      notes: `CR ${crStr} · SRD 5.2 (CC-BY-4.0)`,
      active: true,
      autoHealOnLongRest: true,
      scalingMode: 'none',
    },
  };
}

async function main() {
  console.log('Fetching SRD 5.2 (srd-2024) from Open5e v2...');
  const [spells, weapons, armor, items, magicitems, feats, classes, species, backgrounds, creatures] =
    await Promise.all([
      fetchAll('spells'),
      fetchAll('weapons'),
      fetchAll('armor'),
      fetchAll('items'),
      fetchAll('magicitems'),
      fetchAll('feats'),
      fetchAll('classes'),
      fetchAll('species'),
      fetchAll('backgrounds'),
      fetchAll('creatures'),
    ]);

  console.log('Fetched raw counts:', {
    spells: spells.length,
    weapons: weapons.length,
    armor: armor.length,
    items: items.length,
    magicitems: magicitems.length,
    feats: feats.length,
    classes: classes.length,
    species: species.length,
    backgrounds: backgrounds.length,
    creatures: creatures.length,
  });

  // Lookup real weight & GP cost from general items endpoint for weapons/armor
  const itemMetaByName = new Map();
  for (const i of items) {
    if (!i?.name) continue;
    itemMetaByName.set(String(i.name).toLowerCase(), {
      weight: Number(i.weight) || 0,
      cost: Number(i.cost) || 0,
    });
  }

  // Deduplicate weapons/armor out of general items by lowercase name
  const weaponEntries = weapons.map((w) => {
    const entry = mapWeapon(w);
    const meta = itemMetaByName.get(String(w.name || '').toLowerCase());
    if (meta && entry.itemData) {
      entry.itemData.weight = meta.weight;
      entry.itemData.value = meta.cost;
    }
    return entry;
  });
  const armorEntries = armor.map((a) => {
    const entry = mapArmor(a);
    const meta = itemMetaByName.get(String(a.name || '').toLowerCase());
    if (meta && entry.itemData) {
      entry.itemData.weight = meta.weight;
      entry.itemData.value = meta.cost;
    }
    return entry;
  });
  const specializedItemNames = new Set(
    [...weaponEntries, ...armorEntries].map((e) => e.name.toLowerCase())
  );
  const itemEntries = items
    .filter((i) => !specializedItemNames.has(String(i.name || '').toLowerCase()))
    .map(mapItem);
  const magicItemEntries = magicitems.map(mapMagicItem);

  const allEntries = [
    ...spells.map(mapSpell),
    ...weaponEntries,
    ...armorEntries,
    ...itemEntries,
    ...magicItemEntries,
    ...feats.map(mapFeat),
    ...classes.map(mapClass),
    ...species.map(mapSpecies),
    ...backgrounds.map(mapBackground),
    ...creatures.map(mapCreature),
  ];

  // Guarantee unique IDs across the whole dataset
  const seenIds = new Set();
  const deduped = [];
  for (const e of allEntries) {
    if (seenIds.has(e.id)) continue;
    seenIds.add(e.id);
    deduped.push(e);
  }

  const outPath = path.resolve('src/data/srd2024.json');
  await fs.writeFile(outPath, JSON.stringify(deduped), 'utf8');
  const stats = await fs.stat(outPath);
  const byCat = {};
  for (const e of deduped) byCat[e.category] = (byCat[e.category] ?? 0) + 1;
  console.log(`Wrote ${deduped.length} entries (${(stats.size / 1024).toFixed(1)} KB) to ${outPath}`);
  console.log('By category:', byCat);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
