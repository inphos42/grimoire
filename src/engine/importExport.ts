import type {
  AbilityKey,
  Character,
  ClassEntry,
  CompendiumCategory,
  CompendiumEntry,
  Companion,
  CompanionAction,
  CompanionActionKind,
  Condition2024,
  ContainerWeightRule,
  HitDicePool,
  ImportPreview,
  InventoryContainer,
  ItemCategory,
  SkillKey,
  SkillLevel,
  SpellSchool,
  SpellSlotLevel,
  WeaponMastery,
} from '../types/dnd';
import {
  browserXmlParser,
  defaultIdGenerator,
  systemClock,
  type Clock,
  type IdGenerator,
  type XmlParser,
} from './ports';
import {
  clamp,
  clampExhaustion,
  clampLevel,
  CONDITIONS_2024,
  createEmptyCharacter,
  getAbilityMod,
  getArmorClass,
  getProficiencyBonus,
  isSafeImageUrl,
  SKILLS,
} from './rules';
import {
  checkMulticlassPrerequisites,
  CORE_CLASS_NAMES,
  createClassEntry,
  getCharacterClasses,
  getDefaultSpellcastingAbility,
  getTotalClassLevel,
  lookupClassRule,
  syncCharacterClasses,
} from './multiclass';
import { sanitizeContainers } from './containers';
import { crToProficiencyBonus, parseMonsterSize } from './companions';

export interface ImportDependencies {
  xmlParser?: XmlParser;
  clock?: Clock;
  idGenerator?: IdGenerator;
}

const SCHOOL_MAP: Record<string, SpellSchool> = {
  A: 'Abjuration',
  C: 'Conjuration',
  D: 'Divination',
  EN: 'Enchantment',
  EV: 'Evocation',
  I: 'Illusion',
  N: 'Necromancy',
  T: 'Transmutation',
  ABJURATION: 'Abjuration',
  CONJURATION: 'Conjuration',
  DIVINATION: 'Divination',
  ENCHANTMENT: 'Enchantment',
  EVOCATION: 'Evocation',
  ILLUSION: 'Illusion',
  NECROMANCY: 'Necromancy',
  TRANSMUTATION: 'Transmutation',
};

function mapSchool(raw: string | null | undefined): SpellSchool {
  if (!raw) return 'Evocation';
  return SCHOOL_MAP[raw.trim().toUpperCase()] ?? 'Evocation';
}

function mapItemCategory(raw: string | null | undefined): ItemCategory {
  if (!raw) return 'Adventuring Gear';
  const v = raw.toLowerCase();
  if (v === 'w' || v === 'm' || v === 'r' || v.includes('weapon')) return 'Weapon';
  if (v === 'la' || v === 'ma' || v === 'ha' || v.includes('armor')) return 'Armor';
  if (v === 's' || v.includes('shield')) return 'Shield';
  if (v === 'p' || v.includes('potion') || v.includes('consumable')) return 'Consumable';
  if (v.includes('magic') || v === 'wd' || v === 'rg' || v === 'rd' || v === 'st') return 'Magic Item';
  if (v.includes('tool')) return 'Tool';
  if (v === '$' || v.includes('treasure')) return 'Treasure';
  return 'Adventuring Gear';
}

function mapSkillKey(raw: string): SkillKey | null {
  const norm = raw.toLowerCase().replace(/[^a-z]/g, '');
  const found = SKILLS.find((s) => s.key.toLowerCase() === norm || s.label.toLowerCase().replace(/[^a-z]/g, '') === norm);
  return found?.key ?? null;
}

function getChildText(parent: Element, tag: string): string {
  return parent.querySelector(`:scope > ${tag}`)?.textContent?.trim() ?? '';
}

function getAllChildText(parent: Element, tag: string): string[] {
  return Array.from(parent.querySelectorAll(`:scope > ${tag}`))
    .map((el) => el.textContent?.trim() ?? '')
    .filter(Boolean);
}

function parseIntSafe(val: string | number | undefined | null, fallback = 0): number {
  if (typeof val === 'number' && !Number.isNaN(val)) return Math.floor(val);
  const parsed = parseInt(String(val ?? ''), 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function parseFloatSafe(val: string | number | undefined | null, fallback = 0): number {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  const parsed = parseFloat(String(val ?? ''));
  return Number.isNaN(parsed) ? fallback : parsed;
}

function parseFightClubCharacter(
  doc: Document,
  deps: Required<Pick<ImportDependencies, 'clock' | 'idGenerator'>>
): ImportPreview {
  const warnings: string[] = [];
  const charEls = Array.from(doc.querySelectorAll('character'));
  const characters: Character[] = [];

  for (const el of charEls) {
    const name = getChildText(el, 'name') || 'Imported Hero';
    const species = getChildText(el, 'race') || getChildText(el, 'species') || 'Human';
    const background = getChildText(el, 'background') || 'Adventurer';
    const alignment = getChildText(el, 'alignment') || 'Neutral';
    const xp = parseIntSafe(getChildText(el, 'xp'), 0);

    // Multi-class parsing (supports multiple <class> elements or single legacy <class>)
    const classEls = Array.from(el.querySelectorAll(':scope > class'));
    const classes: ClassEntry[] = [];
    for (const cEl of classEls) {
      const named = getChildText(cEl, 'name');
      const resolvedName = named || (cEl.children?.length ? '' : cEl.textContent?.trim() ?? '');
      if (!resolvedName) continue;
      const cSubclass = getChildText(cEl, 'subclass');
      const levelRaw =
        getChildText(cEl, 'level') || (classEls.length === 1 ? getChildText(el, 'level') : '');
      const cLevel = clampLevel(parseIntSafe(levelRaw, 1));
      const cHdRaw = parseIntSafe(getChildText(cEl, 'hd'), 0);
      const cRule = lookupClassRule(resolvedName);
      classes.push(
        createClassEntry(resolvedName, cLevel, cSubclass, {
          id: deps.idGenerator.next('cls'),
          hitDie: cHdRaw || cRule?.hitDie,
        })
      );
    }

    const hdDieFallback = parseIntSafe(getChildText(el, 'hd'), 0);
    if (classes.length === 0) {
      const cName = getChildText(el, 'class') || 'Fighter';
      const cLevel = clampLevel(parseIntSafe(getChildText(el, 'level'), 1));
      classes.push(
        createClassEntry(cName, cLevel, '', {
          id: deps.idGenerator.next('cls'),
          hitDie: hdDieFallback || lookupClassRule(cName)?.hitDie || 8,
        })
      );
    } else if (classes.length === 1 && hdDieFallback && !getChildText(classEls[0], 'hd')) {
      classes[0] = { ...classes[0], hitDie: hdDieFallback };
    }

    const primaryClass = classes[0];
    const level = getTotalClassLevel(classes);

    // Abilities
    const abText = getChildText(el, 'abilities');
    const abilities = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
    if (abText) {
      const nums = abText.split(',').map((s) => parseIntSafe(s, 10));
      if (nums.length >= 6) {
        abilities.str = nums[0];
        abilities.dex = nums[1];
        abilities.con = nums[2];
        abilities.int = nums[3];
        abilities.wis = nums[4];
        abilities.cha = nums[5];
      } else {
        warnings.push(`${name}: Expected 6 comma-separated ability scores, found ${nums.length}.`);
      }
    } else {
      abilities.str = parseIntSafe(getChildText(el, 'str'), 10);
      abilities.dex = parseIntSafe(getChildText(el, 'dex'), 10);
      abilities.con = parseIntSafe(getChildText(el, 'con'), 10);
      abilities.int = parseIntSafe(getChildText(el, 'int'), 10);
      abilities.wis = parseIntSafe(getChildText(el, 'wis'), 10);
      abilities.cha = parseIntSafe(getChildText(el, 'cha'), 10);
    }

    const hpMaxRaw = getChildText(el, 'hpMax') || getChildText(el, 'hp');
    const hpMax = Math.max(1, parseIntSafe(hpMaxRaw, 10));
    if (!hpMaxRaw) warnings.push(`${name}: Missing max HP in XML; defaulted to 10.`);
    const hpCurrent = Math.max(0, Math.min(hpMax, parseIntSafe(getChildText(el, 'hpCurrent') || hpMaxRaw, hpMax)));
    const hpTemp = Math.max(0, parseIntSafe(getChildText(el, 'hpTemp'), 0));

    const acTotal = parseIntSafe(getChildText(el, 'ac'), 10);
    const speed = parseIntSafe(getChildText(el, 'speed'), 30);

    const saves = { str: false, dex: false, con: false, int: false, wis: false, cha: false };
    getChildText(el, 'saves')
      .split(',')
      .map((s) => s.trim().toLowerCase().slice(0, 3))
      .forEach((k) => {
        if (k in saves) saves[k as AbilityKey] = true;
      });

    const primaryAbility =
      classes.map((c) => getDefaultSpellcastingAbility(c)).find(Boolean) ?? 'int';

    const baseChar = createEmptyCharacter(
      {
        id: deps.idGenerator.next('imp-fc'),
        name,
        species,
        className: primaryClass.name,
        subclass: primaryClass.subclass,
        background,
        alignment,
        level,
        xp,
        hp: { current: hpCurrent, max: hpMax, temp: hpTemp },
        hitDice: { die: primaryClass.hitDie, current: level, max: level },
        ac: { base: acTotal, addDex: false, dexCap: 0, bonus: 0, shield: 0 },
        baseSpeed: speed,
        abilities,
        saves,
        notes: getChildText(el, 'notes') || '',
        backstory: getChildText(el, 'backstory') || '',
      },
      deps
    );
    baseChar.spellcasting.ability = primaryAbility;

    const char = syncCharacterClasses(baseChar, classes, {
      autoApplySpellSlots: classes.length > 1,
    });

    for (const w of checkMulticlassPrerequisites(classes, abilities)) {
      warnings.push(`${name}: ${w}`);
    }

    // Skills
    for (const sEl of Array.from(el.querySelectorAll(':scope > skill'))) {
      const sk = mapSkillKey(getChildText(sEl, 'name'));
      if (sk) {
        const prof = parseIntSafe(getChildText(sEl, 'proficiency'), 1);
        char.skills[sk] = prof >= 2 ? 'expertise' : prof === 1 ? 'proficient' : 'none';
      }
    }

    // Weapons / Attacks
    for (const aEl of Array.from(el.querySelectorAll(':scope > weapon, :scope > attack'))) {
      const aName = getChildText(aEl, 'name');
      if (!aName) continue;
      char.attacks.push({
        id: deps.idGenerator.next('atk'),
        name: aName,
        ability: 'str',
        proficient: true,
        magicBonus: parseIntSafe(getChildText(aEl, 'magic'), 0),
        customToHit: getChildText(aEl, 'toHit') ? parseIntSafe(getChildText(aEl, 'toHit')) : null,
        damageDice: getChildText(aEl, 'dmg1') || getChildText(aEl, 'damage') || '1d6',
        damageType: getChildText(aEl, 'damageType') || 'Slashing',
        range: getChildText(aEl, 'range') || '5 ft',
        properties: getChildText(aEl, 'property') || '',
        mastery: (getChildText(aEl, 'mastery') as WeaponMastery) || 'None',
      });
    }

    // Spells
    for (const spEl of Array.from(el.querySelectorAll(':scope > spell'))) {
      const spName = getChildText(spEl, 'name');
      if (!spName) continue;
      const lvl = Math.max(0, Math.min(9, parseIntSafe(getChildText(spEl, 'level'), 0)));
      char.spellcasting.spells.push({
        id: deps.idGenerator.next('sp'),
        name: spName,
        level: lvl,
        school: mapSchool(getChildText(spEl, 'school')),
        castingTime: getChildText(spEl, 'time') || 'Action',
        range: getChildText(spEl, 'range') || '60 ft',
        components: getChildText(spEl, 'components') || 'V, S',
        duration: getChildText(spEl, 'duration') || 'Instantaneous',
        concentration: /concentration/i.test(getChildText(spEl, 'duration')),
        ritual: getChildText(spEl, 'ritual').toUpperCase() === 'YES',
        prepared: true,
        description: getAllChildText(spEl, 'text').join('\n\n'),
        damageFormula: getChildText(spEl, 'roll') || undefined,
        sourceClass: getChildText(spEl, 'sourceClass') || undefined,
      });
    }

    // Items
    for (const iEl of Array.from(el.querySelectorAll(':scope > item'))) {
      const iName = getChildText(iEl, 'name');
      if (!iName) continue;
      char.inventory.push({
        id: deps.idGenerator.next('inv'),
        name: iName,
        category: mapItemCategory(getChildText(iEl, 'type')),
        qty: Math.max(1, parseIntSafe(getChildText(iEl, 'qty') || getChildText(iEl, 'quantity'), 1)),
        weight: parseFloatSafe(getChildText(iEl, 'weight'), 0),
        value: parseFloatSafe(getChildText(iEl, 'value'), 0),
        equipped: getChildText(iEl, 'equipped').toLowerCase() === 'yes' || getChildText(iEl, 'equipped') === 'true',
        requiresAttunement: /attune/i.test(getChildText(iEl, 'text')),
        attuned: false,
        notes: getAllChildText(iEl, 'text').join(' '),
      });
    }

    // Features
    for (const fEl of Array.from(el.querySelectorAll(':scope > feat, :scope > feature'))) {
      const fName = getChildText(fEl, 'name');
      if (!fName) continue;
      char.features.push({
        id: deps.idGenerator.next('feat'),
        name: fName,
        source: getChildText(fEl, 'source') || 'Imported',
        actionType: 'Passive',
        description: getAllChildText(fEl, 'text').join('\n\n'),
      });
    }

    // Coins
    const coinsEl = el.querySelector(':scope > coins');
    if (coinsEl) {
      char.coins = {
        cp: parseIntSafe(getChildText(coinsEl, 'cp'), 0),
        sp: parseIntSafe(getChildText(coinsEl, 'sp'), 0),
        ep: parseIntSafe(getChildText(coinsEl, 'ep'), 0),
        gp: parseIntSafe(getChildText(coinsEl, 'gp'), 0),
        pp: parseIntSafe(getChildText(coinsEl, 'pp'), 0),
      };
    }

    characters.push(char);
  }

  return {
    format: 'fight-club-character',
    formatLabel: 'Fight Club 5e XML (Character)',
    characters,
    compendiumEntries: [],
    warnings,
  };
}

function parseFightClubCompendium(
  doc: Document,
  deps: Required<Pick<ImportDependencies, 'idGenerator'>>
): ImportPreview {
  const warnings: string[] = [];
  const entries: CompendiumEntry[] = [];

  for (const sp of Array.from(doc.querySelectorAll('compendium > spell'))) {
    const name = getChildText(sp, 'name');
    if (!name) continue;
    const level = Math.max(0, Math.min(9, parseIntSafe(getChildText(sp, 'level'), 0)));
    const school = mapSchool(getChildText(sp, 'school'));
    const text = getAllChildText(sp, 'text').join('\n\n');
    const roll = getChildText(sp, 'roll') || undefined;
    entries.push({
      id: deps.idGenerator.next('fc-sp'),
      name,
      category: 'Spells',
      subtitle: `${level === 0 ? 'Cantrip' : `Level ${level}`} · ${school}`,
      summary: text.slice(0, 220) || 'Imported spell.',
      source: 'Fight Club XML',
      spellData: {
        name,
        level,
        school,
        castingTime: getChildText(sp, 'time') || 'Action',
        range: getChildText(sp, 'range') || '60 ft',
        components: getChildText(sp, 'components') || 'V, S',
        duration: getChildText(sp, 'duration') || 'Instantaneous',
        concentration: /concentration/i.test(getChildText(sp, 'duration')),
        ritual: getChildText(sp, 'ritual').toUpperCase() === 'YES',
        prepared: true,
        description: text,
        damageFormula: roll,
      },
    });
  }

  for (const it of Array.from(doc.querySelectorAll('compendium > item'))) {
    const name = getChildText(it, 'name');
    if (!name) continue;
    const text = getAllChildText(it, 'text').join('\n\n');
    const category = mapItemCategory(getChildText(it, 'type'));
    entries.push({
      id: deps.idGenerator.next('fc-it'),
      name,
      category: 'Items',
      subtitle: `${category} · ${getChildText(it, 'weight') || '0'} lb`,
      summary: text.slice(0, 220) || 'Imported item.',
      source: 'Fight Club XML',
      itemData: {
        name,
        category,
        qty: 1,
        weight: parseFloatSafe(getChildText(it, 'weight'), 0),
        value: parseFloatSafe(getChildText(it, 'value'), 0),
        equipped: false,
        requiresAttunement: /attune/i.test(text),
        attuned: false,
        notes: text,
      },
    });
  }

  for (const ft of Array.from(doc.querySelectorAll('compendium > feat'))) {
    const name = getChildText(ft, 'name');
    if (!name) continue;
    const text = getAllChildText(ft, 'text').join('\n\n');
    entries.push({
      id: deps.idGenerator.next('fc-ft'),
      name,
      category: 'Feats',
      subtitle: 'Feat',
      summary: text.slice(0, 220) || 'Imported feat.',
      source: 'Fight Club XML',
      featureData: {
        name,
        source: 'Imported Feat',
        actionType: 'Passive',
        description: text,
      },
    });
  }

  for (const mon of Array.from(doc.querySelectorAll('compendium > monster'))) {
    const name = getChildText(mon, 'name');
    if (!name) continue;
    const cr = getChildText(mon, 'cr') || '?';
    const acRaw = getChildText(mon, 'ac') || '?';
    const hpRaw = getChildText(mon, 'hp') || '?';
    const rawSize = getChildText(mon, 'size');
    const type = getChildText(mon, 'type') || 'Creature';
    const speed = getChildText(mon, 'speed') || '30 ft';
    const companionData = parseFightClubMonsterCompanion(mon, name, type, rawSize, acRaw, hpRaw, speed, cr, deps);
    const descriptionText = getAllChildText(mon, 'description').join(' ').trim();
    const summary =
      descriptionText.slice(0, 220) ||
      companionData.traits.slice(0, 220) ||
      `CR ${cr} monster imported from XML.`;
    const stats: Record<string, string> = {
      'AC / HP': `${acRaw} / ${hpRaw}`,
      Speed: speed,
      CR: cr,
      'STR / DEX / CON': `${companionData.abilities.str} / ${companionData.abilities.dex} / ${companionData.abilities.con}`,
    };
    entries.push({
      id: deps.idGenerator.next('fc-mon'),
      name,
      category: 'Monsters',
      subtitle: `${companionData.size} ${type} · CR ${cr} · AC ${companionData.ac} · HP ${companionData.hp.max}`,
      summary,
      source: 'Fight Club XML',
      stats,
      companionData,
    });
  }

  if (entries.length === 0) {
    warnings.push('No recognized <spell>, <item>, <feat>, or <monster> nodes found inside <compendium>.');
  }

  return {
    format: 'fight-club-compendium',
    formatLabel: 'Fight Club 5e XML (Compendium)',
    characters: [],
    compendiumEntries: entries,
    warnings,
  };
}

function parseCharacterCraftCharacter(
  json: Record<string, unknown>,
  deps: Required<Pick<ImportDependencies, 'clock' | 'idGenerator'>>
): ImportPreview {
  const warnings: string[] = [];
  const ab = (json.abilities ?? json.abilityScores ?? {}) as Record<string, number>;
  const hpObj = (json.hp ?? json.hitPoints ?? {}) as Record<string, number>;
  const coinsObj = (json.coins ?? json.currency ?? {}) as Record<string, number>;

  const name = String(json.name ?? 'Imported Character');
  const level = clampLevel(parseIntSafe(json.level as number, 1));
  if (!json.hp && !json.hitPoints) {
    warnings.push(`${name}: No hp object found; defaulted to 10/10.`);
  }

  const parsedClasses: ClassEntry[] = [];
  if (Array.isArray(json.classes)) {
    for (const c of json.classes as Record<string, unknown>[]) {
      const cName = String(c.name ?? 'Fighter').trim() || 'Fighter';
      const cSub = String(c.subclass ?? '');
      const cLvl = clampLevel(parseIntSafe(c.level as number, 1));
      const cDie = parseIntSafe(c.hitDie as number, 0) || undefined;
      const cAb =
        c.spellcastingAbility === 'int' ||
        c.spellcastingAbility === 'wis' ||
        c.spellcastingAbility === 'cha'
          ? (c.spellcastingAbility as AbilityKey)
          : undefined;
      parsedClasses.push(
        createClassEntry(cName, cLvl, cSub, {
          id: typeof c.id === 'string' && c.id ? c.id : deps.idGenerator.next('cls'),
          hitDie: cDie,
          spellcastingAbility: cAb,
        })
      );
    }
  }
  const hasExplicitClasses = parsedClasses.length > 0;
  const fallbackClassName = String(json.className ?? json.class ?? 'Fighter');
  const fallbackSubclass = String(json.subclass ?? '');
  const fallbackHitDie =
    parseIntSafe((json.hitDice as Record<string, number>)?.die ?? 0, 0) ||
    lookupClassRule(fallbackClassName)?.hitDie ||
    8;
  const classes = hasExplicitClasses
    ? parsedClasses
    : [
        createClassEntry(fallbackClassName, level, fallbackSubclass, {
          id: deps.idGenerator.next('cls'),
          hitDie: fallbackHitDie,
        }),
      ];
  const resolvedLevel = hasExplicitClasses ? getTotalClassLevel(classes) : level;

  const hpMax = Math.max(1, parseIntSafe(hpObj.max ?? 10, 10));
  const hpCurrent = clamp(parseIntSafe(hpObj.current ?? hpMax, hpMax), 0, hpMax);
  const hpTemp = Math.max(0, parseIntSafe(hpObj.temp ?? 0, 0));

  const savesObj = (json.saves ?? {}) as Record<string, unknown>;
  const saves = {
    str: Boolean(savesObj.str),
    dex: Boolean(savesObj.dex),
    con: Boolean(savesObj.con),
    int: Boolean(savesObj.int),
    wis: Boolean(savesObj.wis),
    cha: Boolean(savesObj.cha),
  };

  const skillsObj = (json.skills ?? {}) as Record<string, unknown>;
  const skills = SKILLS.reduce(
    (acc, s) => {
      const raw = skillsObj[s.key];
      const level: SkillLevel =
        raw === 'expertise' || raw === 'proficient' || raw === 'none' ? raw : 'none';
      acc[s.key] = level;
      return acc;
    },
    {} as Character['skills']
  );

  const validConditions = new Set<Condition2024>(CONDITIONS_2024.map((c) => c.name));
  const conditions: Condition2024[] = Array.isArray(json.conditions)
    ? Array.from(
        new Set(
          json.conditions.filter(
            (c): c is Condition2024 => typeof c === 'string' && validConditions.has(c as Condition2024)
          )
        )
      )
    : [];

  const deathSavesObj = (json.deathSaves ?? {}) as Record<string, unknown>;
  const deathSaves = {
    successes: clamp(parseIntSafe(deathSavesObj.successes as number, 0), 0, 3),
    failures: clamp(parseIntSafe(deathSavesObj.failures as number, 0), 0, 3),
  };

  const baseChar = createEmptyCharacter(
    {
      id: deps.idGenerator.next('imp-cc'),
      name,
      portraitUrl: typeof json.portraitUrl === 'string' ? json.portraitUrl : undefined,
      species: String(json.species ?? json.race ?? 'Human'),
      className: classes[0].name,
      subclass: classes[0].subclass,
      background: String(json.background ?? 'Adventurer'),
      alignment: String(json.alignment ?? 'Neutral'),
      level: resolvedLevel,
      xp: parseIntSafe(json.xp as number, 0),
      hp: {
        current: hpCurrent,
        max: hpMax,
        temp: hpTemp,
      },
      hitDice: {
        die: classes[0].hitDie,
        current: clamp(
          parseIntSafe((json.hitDice as Record<string, number>)?.current ?? resolvedLevel, resolvedLevel),
          0,
          Math.max(1, parseIntSafe((json.hitDice as Record<string, number>)?.max ?? resolvedLevel, resolvedLevel))
        ),
        max: Math.max(1, parseIntSafe((json.hitDice as Record<string, number>)?.max ?? resolvedLevel, resolvedLevel)),
      },
      baseSpeed: parseIntSafe((json.baseSpeed ?? json.speed) as number, 30),
      initiativeBonus: parseIntSafe(json.initiativeBonus as number, 0),
      heroicInspiration: (() => {
        const max = clamp(parseIntSafe(json.heroicInspirationMax as number, 1), 1, 3);
        const count =
          typeof json.heroicInspirationCount === 'number' && Number.isFinite(json.heroicInspirationCount)
            ? clamp(Math.floor(json.heroicInspirationCount), 0, max)
            : Boolean(json.heroicInspiration)
              ? 1
              : 0;
        return count > 0;
      })(),
      heroicInspirationMax: clamp(parseIntSafe(json.heroicInspirationMax as number, 1), 1, 3),
      heroicInspirationCount: (() => {
        const max = clamp(parseIntSafe(json.heroicInspirationMax as number, 1), 1, 3);
        if (
          typeof json.heroicInspirationCount === 'number' &&
          Number.isFinite(json.heroicInspirationCount)
        ) {
          return clamp(Math.floor(json.heroicInspirationCount), 0, max);
        }
        return Boolean(json.heroicInspiration) ? 1 : 0;
      })(),
      exhaustion: clampExhaustion(parseIntSafe(json.exhaustion as number, 0)),
      deathSaves,
      conditions,
      attunementLimit: Math.max(0, parseIntSafe(json.attunementLimit as number, 3)),
      abilities: {
        str: parseIntSafe(ab.str ?? ab.STR ?? 10, 10),
        dex: parseIntSafe(ab.dex ?? ab.DEX ?? 10, 10),
        con: parseIntSafe(ab.con ?? ab.CON ?? 10, 10),
        int: parseIntSafe(ab.int ?? ab.INT ?? 10, 10),
        wis: parseIntSafe(ab.wis ?? ab.WIS ?? 10, 10),
        cha: parseIntSafe(ab.cha ?? ab.CHA ?? 10, 10),
      },
      saves,
      skills,
      senses: typeof json.senses === 'string' ? json.senses : 'Passive Perception 10',
      languages: typeof json.languages === 'string' ? json.languages : 'Common',
      proficiencies: typeof json.proficiencies === 'string' ? json.proficiencies : '',
      coins: {
        cp: Math.max(0, parseIntSafe(coinsObj.cp ?? 0, 0)),
        sp: Math.max(0, parseIntSafe(coinsObj.sp ?? 0, 0)),
        ep: Math.max(0, parseIntSafe(coinsObj.ep ?? 0, 0)),
        gp: Math.max(0, parseIntSafe(coinsObj.gp ?? 0, 0)),
        pp: Math.max(0, parseIntSafe(coinsObj.pp ?? 0, 0)),
      },
      notes: String(json.notes ?? ''),
      backstory: String(json.backstory ?? ''),
      companions: Array.isArray(json.companions)
        ? (json.companions as Character['companions'])!.filter(
            (c) => c && typeof c === 'object' && typeof c.name === 'string'
          )
        : [],
    },
    deps
  );

  if (Array.isArray(json.hitDicePools) && json.hitDicePools.length > 0) {
    const pools: HitDicePool[] = (json.hitDicePools as Record<string, unknown>[])
      .map((p) => {
        const die = parseIntSafe(p.die as number, 8) || 8;
        const max = Math.max(1, parseIntSafe(p.max as number, 1));
        const current = Math.max(0, Math.min(max, parseIntSafe(p.current as number, max)));
        return { die, current, max };
      });
    if (pools.length > 0) {
      baseChar.hitDicePools = pools;
      baseChar.hitDice = pools[0];
    }
  }

  const scInput = json.spellcasting as Record<string, unknown> | undefined;
  if (scInput?.ability === 'int' || scInput?.ability === 'wis' || scInput?.ability === 'cha') {
    baseChar.spellcasting.ability = scInput.ability;
  } else {
    const detectedAb = classes.map((c) => getDefaultSpellcastingAbility(c)).find(Boolean);
    if (detectedAb) baseChar.spellcasting.ability = detectedAb;
  }

  const hasExplicitSlots = Boolean(scInput?.slots && typeof scInput.slots === 'object');
  if (hasExplicitSlots) {
    const slotsObj = scInput!.slots as Record<string, Record<string, number>>;
    const nextSlots: Record<number, SpellSlotLevel> = { ...baseChar.spellcasting.slots };
    for (let lvl = 1; lvl <= 9; lvl++) {
      const s = slotsObj[String(lvl)];
      if (s) {
        const max = Math.max(0, parseIntSafe(s.max, 0));
        const current = Math.max(0, Math.min(max, parseIntSafe(s.current, max)));
        nextSlots[lvl] = { current, max };
      }
    }
    baseChar.spellcasting.slots = nextSlots;
  }
  if (scInput?.pactMagic && typeof scInput.pactMagic === 'object') {
    const pm = scInput.pactMagic as Record<string, number>;
    const max = Math.max(0, parseIntSafe(pm.max, 0));
    baseChar.spellcasting.pactMagic = {
      level: Math.max(1, Math.min(5, parseIntSafe(pm.level, 1))),
      max,
      current: Math.max(0, Math.min(max, parseIntSafe(pm.current, max))),
    };
  }
  if (typeof scInput?.concentratingSpellId === 'string') {
    baseChar.spellcasting.concentratingSpellId = scInput.concentratingSpellId;
  }

  const char = syncCharacterClasses(baseChar, classes, {
    autoApplySpellSlots: classes.length > 1 && !hasExplicitSlots,
  });

  for (const w of checkMulticlassPrerequisites(classes, char.abilities)) {
    warnings.push(`${name}: ${w}`);
  }

  if (json.ac && typeof json.ac === 'object') {
    const acObj = json.ac as Record<string, unknown>;
    char.ac = {
      base: parseIntSafe(acObj.base as number, 10),
      addDex: Boolean(acObj.addDex ?? true),
      dexCap: acObj.dexCap === null || acObj.dexCap === undefined ? null : parseIntSafe(acObj.dexCap as number, 2),
      bonus: parseIntSafe(acObj.bonus as number, 0),
      shield: parseIntSafe(acObj.shield as number, 0),
    };
  } else if (typeof json.ac === 'number') {
    char.ac = { base: json.ac, addDex: false, dexCap: 0, bonus: 0, shield: 0 };
  }

  if (Array.isArray(json.attacks)) {
    for (const a of json.attacks as Record<string, unknown>[]) {
      char.attacks.push({
        id: deps.idGenerator.next('atk'),
        name: String(a.name ?? 'Attack'),
        ability: (String(a.ability ?? 'str').toLowerCase() as AbilityKey) || 'str',
        proficient: a.proficient !== false,
        magicBonus: parseIntSafe(a.magicBonus as number, 0),
        customToHit:
          a.customToHit === null || a.customToHit === undefined
            ? null
            : parseIntSafe(a.customToHit as number, 0),
        damageDice: String(a.damageDice ?? a.damage ?? '1d6'),
        damageBonus:
          a.damageBonus === null || a.damageBonus === undefined
            ? null
            : parseIntSafe(a.damageBonus as number, 0),
        damageType: String(a.damageType ?? 'Slashing'),
        range: String(a.range ?? '5 ft'),
        properties: String(a.properties ?? ''),
        mastery: (String(a.mastery ?? 'None') as WeaponMastery) || 'None',
        notes: a.notes ? String(a.notes) : undefined,
      });
    }
  }

  if (Array.isArray(json.features)) {
    for (const f of json.features as Record<string, unknown>[]) {
      char.features.push({
        id: deps.idGenerator.next('feat'),
        name: String(f.name ?? 'Feature'),
        source: String(f.source ?? 'Imported'),
        actionType: (String(f.actionType ?? 'Passive') as Character['features'][0]['actionType']),
        description: String(f.description ?? ''),
      });
    }
  }

  if (Array.isArray(json.resources)) {
    for (const r of json.resources as Record<string, unknown>[]) {
      const max = Math.max(1, parseIntSafe(r.max as number, 1));
      const shortRestRecovery =
        typeof r.shortRestRecovery === 'number' && !Number.isNaN(r.shortRestRecovery)
          ? Math.max(0, Math.floor(r.shortRestRecovery))
          : undefined;
      char.resources.push({
        id: deps.idGenerator.next('res'),
        name: String(r.name ?? 'Resource'),
        current: clamp(parseIntSafe(r.current as number, max), 0, max),
        max,
        recharge: (String(r.recharge ?? 'Long') as Character['resources'][0]['recharge']),
        shortRestRecovery,
        notes: r.notes ? String(r.notes) : undefined,
      });
    }
  }

  const sc = json.spellcasting as Record<string, unknown> | undefined;
  const spellsArr = (sc?.spells ?? json.spells ?? []) as Record<string, unknown>[];
  if (Array.isArray(spellsArr)) {
    for (const sp of spellsArr) {
      const id =
        typeof sp.id === 'string' && sp.id ? sp.id : deps.idGenerator.next('sp');
      char.spellcasting.spells.push({
        id,
        name: String(sp.name ?? 'Spell'),
        level: Math.max(0, Math.min(9, parseIntSafe(sp.level as number, 0))),
        school: mapSchool(String(sp.school ?? 'Evocation')),
        castingTime: String(sp.castingTime ?? 'Action'),
        range: String(sp.range ?? '60 ft'),
        components: String(sp.components ?? 'V, S'),
        duration: String(sp.duration ?? 'Instantaneous'),
        concentration: Boolean(sp.concentration),
        ritual: Boolean(sp.ritual),
        prepared: sp.prepared !== false,
        description: String(sp.description ?? ''),
        attackRoll: Boolean(sp.attackRoll),
        saveAbility: (sp.saveAbility as AbilityKey | '') ?? '',
        damageFormula: sp.damageFormula ? String(sp.damageFormula) : undefined,
        damageType: sp.damageType ? String(sp.damageType) : undefined,
        healingFormula: sp.healingFormula ? String(sp.healingFormula) : undefined,
        sourceClass: sp.sourceClass ? String(sp.sourceClass) : undefined,
      });
    }
  }
  if (
    char.spellcasting.concentratingSpellId &&
    !char.spellcasting.spells.some((s) => s.id === char.spellcasting.concentratingSpellId)
  ) {
    char.spellcasting.concentratingSpellId = null;
  }

  const containerIdMap = new Map<string, string>();
  if (Array.isArray(json.containers)) {
    const rawContainers = json.containers as Record<string, unknown>[];
    const staged: { oldParentId: string | null; container: InventoryContainer }[] = [];
    for (const c of rawContainers) {
      if (!c || typeof c !== 'object' || typeof c.name !== 'string') continue;
      const oldId = typeof c.id === 'string' ? c.id : '';
      const newId = deps.idGenerator.next('bag');
      if (oldId) containerIdMap.set(oldId, newId);
      const rawRule = String(c.weightRule ?? 'normal');
      const weightRule: ContainerWeightRule =
        rawRule === 'weightless-contents' || rawRule === 'stored' ? rawRule : 'normal';
      const capRaw = c.capacity;
      const capacity =
        capRaw === null || capRaw === undefined || capRaw === ''
          ? null
          : Math.max(0, parseFloatSafe(capRaw as number, 0));
      staged.push({
        oldParentId: typeof c.parentId === 'string' && c.parentId ? c.parentId : null,
        container: {
          id: newId,
          name: c.name,
          parentId: null,
          weight: Math.max(0, parseFloatSafe(c.weight as number, 0)),
          capacity,
          weightRule,
          collapsed: Boolean(c.collapsed),
          notes: c.notes ? String(c.notes) : undefined,
        },
      });
    }
    char.containers = sanitizeContainers(
      staged.map(({ oldParentId, container }) => ({
        ...container,
        parentId: oldParentId ? (containerIdMap.get(oldParentId) ?? null) : null,
      }))
    );
  }

  if (Array.isArray(json.inventory)) {
    for (const it of json.inventory as Record<string, unknown>[]) {
      const rawContainerId = typeof it.containerId === 'string' ? it.containerId : '';
      const mappedContainerId = rawContainerId
        ? (containerIdMap.get(rawContainerId) ?? null)
        : null;
      char.inventory.push({
        id: deps.idGenerator.next('inv'),
        name: String(it.name ?? 'Item'),
        category: mapItemCategory(String(it.category ?? 'Other')),
        qty: Math.max(1, parseIntSafe(it.qty as number, 1)),
        weight: parseFloatSafe(it.weight as number, 0),
        value: parseFloatSafe(it.value as number, 0),
        equipped: Boolean(it.equipped),
        requiresAttunement: Boolean(it.requiresAttunement),
        attuned: Boolean(it.attuned),
        containerId: mappedContainerId,
        notes: it.notes ? String(it.notes) : undefined,
      });
    }
  }

  return {
    format: 'character-craft-character',
    formatLabel: 'Character Craft 5.5e JSON (Sheet)',
    characters: [char],
    compendiumEntries: [],
    warnings,
  };
}

function parseCharacterCraftCompendium(
  json: Record<string, unknown>,
  deps: Required<Pick<ImportDependencies, 'idGenerator'>>
): ImportPreview {
  const warnings: string[] = [];
  const entries: CompendiumEntry[] = [];
  const list = Array.isArray(json.entries)
    ? (json.entries as Record<string, unknown>[])
    : Array.isArray(json.compendium)
      ? (json.compendium as Record<string, unknown>[])
      : [];

  for (const item of list) {
    const name = String(item.name ?? '').trim();
    if (!name) continue;
    const rawCat = String(item.category ?? 'Spells');
    const validCats: CompendiumCategory[] = [
      'Spells',
      'Items',
      'Feats',
      'Classes',
      'Species',
      'Backgrounds',
      'Monsters',
    ];
    const category: CompendiumCategory =
      validCats.find((c) => c.toLowerCase() === rawCat.toLowerCase()) ?? 'Items';
    if (!validCats.some((c) => c.toLowerCase() === rawCat.toLowerCase())) {
      warnings.push(`${name}: Unknown category "${rawCat}", filed under Items.`);
    }

    entries.push({
      id: deps.idGenerator.next('cc-comp'),
      name,
      category,
      subtitle: String(item.subtitle ?? category),
      summary: String(item.summary ?? item.description ?? ''),
      source: String(item.source ?? 'Character Craft JSON'),
      spellData: item.spellData as CompendiumEntry['spellData'],
      itemData: item.itemData as CompendiumEntry['itemData'],
      featureData: item.featureData as CompendiumEntry['featureData'],
      attackData: item.attackData as CompendiumEntry['attackData'],
      companionData:
        item.companionData && typeof item.companionData === 'object'
          ? (item.companionData as CompendiumEntry['companionData'])
          : undefined,
      stats: item.stats as Record<string, string> | undefined,
    });
  }

  if (entries.length === 0) {
    warnings.push('No entries found in JSON compendium array ("entries" or "compendium").');
  }

  return {
    format: 'character-craft-compendium',
    formatLabel: 'Character Craft 5.5e JSON (Homebrew Compendium)',
    characters: [],
    compendiumEntries: entries,
    warnings,
  };
}

const ABILITY_NAME_MAP: Record<string, AbilityKey> = {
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

function parseMonsterActionNode(
  node: Element,
  kind: CompanionActionKind,
  deps: Required<Pick<ImportDependencies, 'idGenerator'>>
): CompanionAction | null {
  const name = getChildText(node, 'name');
  if (!name) return null;
  const text = getAllChildText(node, 'text').join(' ').trim();
  const atkRaw = getChildText(node, 'attack');
  let toHit: number | null = null;
  let damageDice: string | undefined;
  let damageBonus: number | null = null;

  if (atkRaw) {
    const parts = atkRaw.split('|');
    const hitStr = parts[1]?.trim() ?? '';
    const dmgRaw = (parts[2]?.trim() ?? '').replace(/\s+/g, '');
    if (hitStr) toHit = parseIntSafe(hitStr, 0);
    const dmgMatch = dmgRaw.match(/^(\d+d\d+)([+-]\d+)?$/i);
    if (dmgMatch) {
      damageDice = dmgMatch[1];
      damageBonus = dmgMatch[2] ? parseIntSafe(dmgMatch[2], 0) : null;
    } else if (dmgRaw) {
      damageDice = dmgRaw;
    }
  }

  if (toHit === null) {
    const hitMatch = text.match(/([+-]?\d+)\s+to\s+hit/i);
    if (hitMatch) toHit = parseIntSafe(hitMatch[1], 0);
  }
  if (!damageDice) {
    const dmgTextMatch = text.match(/\(([^)]*\d+d\d+[^)]*)\)/i) || text.match(/Hit:\s*(?:\d+\s*)?(\d+d\d+(?:\s*[+-]\s*\d+)?)/i);
    const candidate = (dmgTextMatch?.[1] ?? '').replace(/\s+/g, '');
    const m = candidate.match(/(\d+d\d+)([+-]\d+)?/i);
    if (m) {
      damageDice = m[1];
      damageBonus = m[2] ? parseIntSafe(m[2], 0) : null;
    }
  }

  const dmgTypeMatch = text.match(
    /(\b(?:acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder)\b)\s+damage/i
  );
  const damageType = dmgTypeMatch?.[1]
    ? dmgTypeMatch[1].charAt(0).toUpperCase() + dmgTypeMatch[1].slice(1).toLowerCase()
    : undefined;
  const rangeMatch = text.match(/(?:reach|range)\s+[^,.]+/i);

  return {
    id: deps.idGenerator.next('act'),
    name,
    kind: toHit !== null ? 'Attack' : kind,
    toHit,
    damageDice,
    damageBonus,
    damageType,
    range: rangeMatch?.[0],
    description: text,
  };
}

function parseFightClubMonsterCompanion(
  mon: Element,
  name: string,
  type: string,
  rawSize: string,
  acRaw: string,
  hpRaw: string,
  speed: string,
  cr: string,
  deps: Required<Pick<ImportDependencies, 'idGenerator'>>
): Omit<Companion, 'id'> {
  const size = parseMonsterSize(rawSize, type);
  const ac = parseIntSafe(acRaw, 10);
  const maxHp = Math.max(1, parseIntSafe(hpRaw, 10));
  const pb = crToProficiencyBonus(cr);

  const abilities = {
    str: clamp(parseIntSafe(getChildText(mon, 'str'), 10), 1, 30),
    dex: clamp(parseIntSafe(getChildText(mon, 'dex'), 10), 1, 30),
    con: clamp(parseIntSafe(getChildText(mon, 'con'), 10), 1, 30),
    int: clamp(parseIntSafe(getChildText(mon, 'int'), 10), 1, 30),
    wis: clamp(parseIntSafe(getChildText(mon, 'wis'), 10), 1, 30),
    cha: clamp(parseIntSafe(getChildText(mon, 'cha'), 10), 1, 30),
  };

  const saves = { str: false, dex: false, con: false, int: false, wis: false, cha: false };
  const saveRaw = getAllChildText(mon, 'save').join(', ');
  for (const part of saveRaw.split(',')) {
    const token = part.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
    const ab = ABILITY_NAME_MAP[token];
    if (ab) saves[ab] = true;
  }

  const skills: Companion['skills'] = {};
  const skillRaw = getAllChildText(mon, 'skill').join(', ');
  for (const part of skillRaw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const m = trimmed.match(/^(.*?)\s+([+-]?\d+)\s*$/);
    const skKey = mapSkillKey(m ? m[1] : trimmed);
    if (!skKey) continue;
    const skMeta = SKILLS.find((s) => s.key === skKey)!;
    const baseMod = getAbilityMod(abilities[skMeta.ability]);
    const bonus = m ? parseIntSafe(m[2], baseMod + pb) : baseMod + pb;
    skills[skKey] = bonus >= baseMod + pb * 2 ? 'expertise' : 'proficient';
  }

  const sensesRaw = getChildText(mon, 'senses');
  const passiveRaw = getChildText(mon, 'passive');
  const passiveLabel = passiveRaw
    ? `Passive Perception ${parseIntSafe(passiveRaw, 10 + getAbilityMod(abilities.wis))}`
    : `Passive Perception ${10 + getAbilityMod(abilities.wis)}`;
  const senses = sensesRaw ? `${sensesRaw}, ${passiveLabel}` : passiveLabel;
  const languages = getChildText(mon, 'languages') || '—';

  const traits = Array.from(mon.querySelectorAll('trait'))
    .map((t) => {
      const tName = getChildText(t, 'name');
      const tText = getAllChildText(t, 'text').join(' ').trim();
      return tName ? `${tName}: ${tText}` : tText;
    })
    .filter(Boolean)
    .join(' ');

  const actions: CompanionAction[] = [];
  for (const node of Array.from(mon.querySelectorAll('action'))) {
    const parsed = parseMonsterActionNode(node, 'Action', deps);
    if (parsed) actions.push(parsed);
  }
  for (const node of Array.from(mon.querySelectorAll('bonus'))) {
    const parsed = parseMonsterActionNode(node, 'Bonus', deps);
    if (parsed) actions.push(parsed);
  }
  for (const node of Array.from(mon.querySelectorAll('reaction'))) {
    const parsed = parseMonsterActionNode(node, 'Reaction', deps);
    if (parsed) actions.push(parsed);
  }

  const notes = getAllChildText(mon, 'description').join(' ').trim();

  return {
    name,
    kind: 'Companion',
    creatureType: type,
    size,
    ac,
    hp: { current: maxHp, max: maxHp, temp: 0 },
    speed,
    initiativeBonus: getAbilityMod(abilities.dex),
    proficiencyBonus: pb,
    abilities,
    saves,
    skills,
    senses,
    languages,
    conditions: [],
    actions,
    traits,
    notes: notes || 'Imported from Fight Club 5e XML compendium.',
    active: true,
    autoHealOnLongRest: true,
    scalingMode: 'none',
  };
}

function decodeRawPortraitToDataUrl(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('data:')) {
    return isSafeImageUrl(trimmed) ? trimmed : undefined;
  }
  const cleaned = trimmed.replace(/\s+/g, '');
  if (/^[A-Za-z0-9+/=]+$/.test(cleaned) && cleaned.length >= 32) {
    let mime: string | undefined;
    if (cleaned.startsWith('/9j/')) mime = 'image/jpeg';
    else if (cleaned.startsWith('iVBOR')) mime = 'image/png';
    else if (cleaned.startsWith('R0lGOD')) mime = 'image/gif';
    else if (cleaned.startsWith('UklGR')) mime = 'image/webp';
    if (mime) {
      const url = `data:${mime};base64,${cleaned}`;
      return isSafeImageUrl(url) ? url : undefined;
    }
  }
  return isSafeImageUrl(trimmed) ? trimmed : undefined;
}

function parseGameMasterNameLine(
  line: string,
  fallbackLevel: number
): { species: string; className: string; level: number } {
  const trimmed = line.trim();
  if (!trimmed) return { species: 'Human', className: 'Fighter', level: fallbackLevel };

  // Match trailing "<Class> <Level>" e.g. "Gnome, Rock Sorcerer 2"
  for (const cls of CORE_CLASS_NAMES) {
    const re = new RegExp(`^(.*?)\\s*\\b${cls}\\b(?:\\s+(\\d+))?\\s*$`, 'i');
    const match = trimmed.match(re);
    if (match) {
      const rawSpecies = match[1].replace(/,\s*$/, '').trim();
      const speciesParts = rawSpecies.split(',').map((s) => s.trim()).filter(Boolean);
      const species =
        speciesParts.length === 2 ? `${speciesParts[1]} ${speciesParts[0]}` : rawSpecies || 'Human';
      const lvl = match[2] ? clampLevel(parseIntSafe(match[2], fallbackLevel)) : fallbackLevel;
      return { species, className: cls, level: lvl };
    }
  }

  return { species: trimmed, className: 'Fighter', level: fallbackLevel };
}

function parseGameMasterCharacters(
  doc: Document,
  deps: Required<ImportDependencies>
): ImportPreview {
  const directPcEls = Array.from(doc.querySelectorAll('characters > pc'));
  const pcEls = directPcEls.length > 0 ? directPcEls : Array.from(doc.querySelectorAll('pc'));
  const characters: Character[] = [];
  const warnings: string[] = [];

  for (const el of pcEls) {
    const label = getChildText(el, 'label');
    const metaLine = getChildText(el, 'name');
    const rawLevel = clampLevel(parseIntSafe(getChildText(el, 'level'), 1));
    const parsedMeta = parseGameMasterNameLine(metaLine, rawLevel);
    const name = label || metaLine || 'Imported GM5 Hero';
    const level = rawLevel || parsedMeta.level;

    // Abilities
    const abilities = {
      str: parseIntSafe(getChildText(el, 'str'), 10),
      dex: parseIntSafe(getChildText(el, 'dex'), 10),
      con: parseIntSafe(getChildText(el, 'con'), 10),
      int: parseIntSafe(getChildText(el, 'int'), 10),
      wis: parseIntSafe(getChildText(el, 'wis'), 10),
      cha: parseIntSafe(getChildText(el, 'cha'), 10),
    };

    // HP: "4/18 (2d6)" or "18"
    const hpRaw = getChildText(el, 'hp');
    let hpCurrent = 10;
    let hpMax = 10;
    const rule = lookupClassRule(parsedMeta.className);
    let hitDie = rule?.hitDie ?? 8;
    let hdMax = level;
    const hpFrac = hpRaw.match(/(\d+)\s*\/\s*(\d+)/);
    if (hpFrac) {
      hpCurrent = parseIntSafe(hpFrac[1], 10);
      hpMax = Math.max(1, parseIntSafe(hpFrac[2], 10));
    } else if (hpRaw) {
      const single = Math.max(1, parseIntSafe(hpRaw, 10));
      hpCurrent = single;
      hpMax = single;
    } else {
      warnings.push(`${name}: Missing HP; defaulted to 10/10.`);
    }
    const hdMatch = hpRaw.match(/\((\d+)d(\d+)\)/i);
    if (hdMatch) {
      hdMax = Math.max(1, parseIntSafe(hdMatch[1], level));
      hitDie = parseIntSafe(hdMatch[2], hitDie);
    }
    hpCurrent = Math.max(0, Math.min(hpMax, hpCurrent));

    const acTotal = parseIntSafe(getChildText(el, 'ac'), 10);
    const speed = parseIntSafe(getChildText(el, 'speed'), 30);
    const dexMod = getAbilityMod(abilities.dex);
    const initRaw = getChildText(el, 'init');
    const initiativeBonus = initRaw ? parseIntSafe(initRaw, dexMod) - dexMod : 0;

    // Saves: "Constitution +5"
    const saves = { str: false, dex: false, con: false, int: false, wis: false, cha: false };
    for (const saveLine of getAllChildText(el, 'save')) {
      const token = saveLine.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
      const ab = ABILITY_NAME_MAP[token];
      if (ab) saves[ab] = true;
    }

    // Languages (strip verbose trailing PHB source paragraphs if present)
    const rawLang = getChildText(el, 'languages');
    const langFirstLine = rawLang.split(/\r?\n/)[0]?.trim() ?? '';

    const passiveRaw = getChildText(el, 'passive');
    const senses = passiveRaw
      ? `Passive Perception ${parseIntSafe(passiveRaw, 10)}`
      : `Passive Perception ${10 + getAbilityMod(abilities.wis)}`;

    const portraitUrl = decodeRawPortraitToDataUrl(getChildText(el, 'portrait'));

    const classes: ClassEntry[] = [
      createClassEntry(parsedMeta.className, level, '', {
        id: deps.idGenerator.next('cls'),
        hitDie,
      }),
    ];
    const primaryAbility = getDefaultSpellcastingAbility(classes[0]) ?? 'int';

    const baseChar = createEmptyCharacter(
      {
        id: deps.idGenerator.next('imp-gm5'),
        name,
        species: parsedMeta.species,
        className: parsedMeta.className,
        level,
        portraitUrl,
        hp: { current: hpCurrent, max: hpMax, temp: 0 },
        hitDice: { die: hitDie, current: hdMax, max: hdMax },
        ac: { base: acTotal, addDex: false, dexCap: 0, bonus: 0, shield: 0 },
        baseSpeed: speed,
        initiativeBonus,
        abilities,
        saves,
        senses,
        languages: langFirstLine || 'Common',
      },
      deps
    );
    baseChar.spellcasting.ability = primaryAbility;

    const char = syncCharacterClasses(baseChar, classes, { autoApplySpellSlots: false });

    // Skills: "Deception +5", "Sleight of Hand +5"
    const pb = getProficiencyBonus(level);
    for (const skLine of getAllChildText(el, 'skill')) {
      const m = skLine.match(/^(.*?)\s+([+-]?\d+)\s*$/);
      const skName = m ? m[1] : skLine;
      const skKey = mapSkillKey(skName);
      if (!skKey) continue;
      const skMeta = SKILLS.find((s) => s.key === skKey)!;
      const baseMod = getAbilityMod(abilities[skMeta.ability]);
      const bonus = m ? parseIntSafe(m[2], baseMod + pb) : baseMod + pb;
      char.skills[skKey] = bonus >= baseMod + pb * 2 ? 'expertise' : 'proficient';
    }

    // Actions: <name>, <text>, <attack>|+5|1d4+3</attack>
    for (const aEl of Array.from(el.querySelectorAll(':scope > action'))) {
      const aName = getChildText(aEl, 'name');
      if (!aName) continue;
      const aText = getChildText(aEl, 'text');
      const atkRaw = getChildText(aEl, 'attack');
      const parts = atkRaw.split('|');
      const hitStr = parts[1]?.trim() ?? '';
      const dmgRaw = (parts[2]?.trim() ?? '').replace(/\s+/g, '');
      const hitBonus = hitStr ? parseIntSafe(hitStr, 0) : null;

      const dmgMatch = dmgRaw.match(/^(\d+d\d+)([+-]\d+)?$/i);
      const damageDice = dmgMatch ? dmgMatch[1] : dmgRaw || '1d4';
      const damageBonus = dmgMatch && dmgMatch[2] ? parseIntSafe(dmgMatch[2], 0) : null;

      const dmgTypeMatch = aText.match(
        /(\b(?:acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder)\b)\s+damage/i
      );
      const dmgTypeWord = dmgTypeMatch?.[1]
        ? dmgTypeMatch[1].charAt(0).toUpperCase() + dmgTypeMatch[1].slice(1).toLowerCase()
        : 'Slashing';

      const rangeMatch = aText.match(/(?:reach|range)\s+[^,.]+/i);
      const range = rangeMatch ? rangeMatch[0] : '5 ft.';

      char.attacks.push({
        id: deps.idGenerator.next('atk'),
        name: aName,
        ability: 'none',
        proficient: false,
        magicBonus: 0,
        customToHit: hitBonus,
        damageDice,
        damageBonus,
        damageType: dmgTypeWord,
        range,
        properties: '',
        mastery: 'None',
        notes: aText || undefined,
      });
    }

    // Spell slots: "3,0,0,0,0,0,0,0,0"
    const slotsRaw = getChildText(el, 'slots');
    if (slotsRaw) {
      const nums = slotsRaw.split(',').map((s) => Math.max(0, parseIntSafe(s, 0)));
      nums.slice(0, 9).forEach((max, idx) => {
        const lvl = idx + 1;
        char.spellcasting.slots[lvl] = { current: max, max };
      });
    }

    // Spells: "Burning Hands,Color Spray,..."
    const spellsRaw = getChildText(el, 'spells');
    if (spellsRaw) {
      const names = spellsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const spName of names) {
        char.spellcasting.spells.push({
          id: deps.idGenerator.next('sp'),
          name: spName,
          level: 1,
          school: 'Evocation',
          castingTime: '1 Action',
          range: '60 ft.',
          components: 'V, S',
          duration: 'Instantaneous',
          concentration: false,
          ritual: false,
          prepared: true,
          sourceClass: parsedMeta.className,
          description: 'Imported from Game Master 5e XML. Verify spell level, school, and text.',
        });
      }
      if (names.length > 0) {
        warnings.push(
          `${name}: Game Master 5e XML only exports spell names (${names.length}); verify spell levels and descriptions in the Spells tab.`
        );
      }
    }

    warnings.push(
      `${name}: Game Master 5e XML omits background, features, and inventory items—review those tabs after import.`
    );

    characters.push(char);
  }

  if (characters.length === 0) {
    return {
      format: 'unknown',
      formatLabel: 'Empty Game Master 5e XML',
      characters: [],
      compendiumEntries: [],
      warnings,
      error: 'No <pc> character elements found inside <characters>.',
    };
  }

  return {
    format: 'game-master-character',
    formatLabel: 'Game Master 5e XML (Characters)',
    characters,
    compendiumEntries: [],
    warnings,
  };
}

export function detectAndParseImport(
  rawText: string,
  dependencies?: ImportDependencies
): ImportPreview {
  const deps = {
    xmlParser: dependencies?.xmlParser ?? browserXmlParser,
    clock: dependencies?.clock ?? systemClock,
    idGenerator: dependencies?.idGenerator ?? defaultIdGenerator,
  };
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      format: 'unknown',
      formatLabel: 'Empty Input',
      characters: [],
      compendiumEntries: [],
      warnings: [],
      error: 'Paste XML/JSON text or upload a file to preview.',
    };
  }

  if (trimmed.startsWith('<')) {
    const doc = deps.xmlParser.parse(trimmed);
    const parseErr = doc.querySelector('parsererror');
    if (parseErr) {
      return {
        format: 'unknown',
        formatLabel: 'Invalid XML',
        characters: [],
        compendiumEntries: [],
        warnings: [],
        error: 'Could not parse XML. Check for unclosed tags or invalid characters.',
      };
    }
    if (doc.querySelector('compendium')) return parseFightClubCompendium(doc, deps);
    if (doc.querySelector('character')) return parseFightClubCharacter(doc, deps);
    if (doc.querySelector('characters > pc') || doc.querySelector('pc')) {
      return parseGameMasterCharacters(doc, deps);
    }
    return {
      format: 'unknown',
      formatLabel: 'Unrecognized XML',
      characters: [],
      compendiumEntries: [],
      warnings: [],
      error: 'Expected Fight Club 5e XML (<character> or <compendium>) or Game Master 5e XML (<characters><pc>).',
    };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const obj = parsed as Record<string, unknown>;
        if (obj.format === 'character-craft-compendium' || Array.isArray(obj.entries) || Array.isArray(obj.compendium)) {
          return parseCharacterCraftCompendium(obj, deps);
        }
        return parseCharacterCraftCharacter(obj, deps);
      }
      if (Array.isArray(parsed)) {
        return parseCharacterCraftCompendium({ entries: parsed }, deps);
      }
    } catch {
      return {
        format: 'unknown',
        formatLabel: 'Invalid JSON',
        characters: [],
        compendiumEntries: [],
        warnings: [],
        error: 'Could not parse JSON. Verify commas, quotes, and brackets.',
      };
    }
  }

  return {
    format: 'unknown',
    formatLabel: 'Unknown Format',
    characters: [],
    compendiumEntries: [],
    warnings: [],
    error: 'Unrecognized format. Provide Fight Club 5e XML (<character> / <compendium>) or Character Craft 5.5e JSON.',
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportFightClubXml(char: Character): string {
  const saves = (Object.entries(char.saves) as [AbilityKey, boolean][])
    .filter(([, prof]) => prof)
    .map(([k]) => k.toUpperCase())
    .join(', ');

  const weaponsXml = char.attacks
    .map(
      (a) => `  <weapon>
    <name>${escapeXml(a.name)}</name>
    <dmg1>${escapeXml(a.damageDice)}</dmg1>
    <damageType>${escapeXml(a.damageType)}</damageType>
    <range>${escapeXml(a.range)}</range>
    <property>${escapeXml(a.properties)}</property>
    <mastery>${escapeXml(a.mastery)}</mastery>
    <magic>${a.magicBonus}</magic>
  </weapon>`
    )
    .join('\n');

  const spellsXml = char.spellcasting.spells
    .map(
      (sp) => `  <spell>
    <name>${escapeXml(sp.name)}</name>
    <level>${sp.level}</level>
    <school>${escapeXml(sp.school)}</school>
    <time>${escapeXml(sp.castingTime)}</time>
    <range>${escapeXml(sp.range)}</range>
    <components>${escapeXml(sp.components)}</components>
    <duration>${escapeXml(sp.duration)}</duration>
    <ritual>${sp.ritual ? 'YES' : 'NO'}</ritual>
    <text>${escapeXml(sp.description)}</text>
    ${sp.damageFormula ? `<roll>${escapeXml(sp.damageFormula)}</roll>` : ''}
    ${sp.sourceClass ? `<sourceClass>${escapeXml(sp.sourceClass)}</sourceClass>` : ''}
  </spell>`
    )
    .join('\n');

  const itemsXml = char.inventory
    .map(
      (it) => `  <item>
    <name>${escapeXml(it.name)}</name>
    <type>${escapeXml(it.category)}</type>
    <qty>${it.qty}</qty>
    <weight>${it.weight}</weight>
    <value>${it.value}</value>
    <equipped>${it.equipped ? 'yes' : 'no'}</equipped>
    ${it.notes ? `<text>${escapeXml(it.notes)}</text>` : ''}
  </item>`
    )
    .join('\n');

  const featsXml = char.features
    .map(
      (f) => `  <feature>
    <name>${escapeXml(f.name)}</name>
    <source>${escapeXml(f.source)}</source>
    <text>${escapeXml(f.description)}</text>
  </feature>`
    )
    .join('\n');

  const acTotal = getArmorClass(char).total;
  const classesXml = getCharacterClasses(char)
    .map(
      (c) => `  <class>
    <name>${escapeXml(c.name)}</name>
    <subclass>${escapeXml(c.subclass)}</subclass>
    <level>${c.level}</level>
    <hd>${c.hitDie}</hd>
  </class>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<character>
  <name>${escapeXml(char.name)}</name>
  <race>${escapeXml(char.species)}</race>
  <background>${escapeXml(char.background)}</background>
  <alignment>${escapeXml(char.alignment)}</alignment>
  <xp>${char.xp}</xp>
${classesXml}
  <abilities>${char.abilities.str},${char.abilities.dex},${char.abilities.con},${char.abilities.int},${char.abilities.wis},${char.abilities.cha}</abilities>
  <hpMax>${char.hp.max}</hpMax>
  <hpCurrent>${char.hp.current}</hpCurrent>
  <hpTemp>${char.hp.temp}</hpTemp>
  <ac>${acTotal}</ac>
  <speed>${char.baseSpeed}</speed>
  <hd>${char.hitDice.die}</hd>
  <saves>${saves}</saves>
  <coins>
    <cp>${char.coins.cp}</cp>
    <sp>${char.coins.sp}</sp>
    <ep>${char.coins.ep}</ep>
    <gp>${char.coins.gp}</gp>
    <pp>${char.coins.pp}</pp>
  </coins>
${weaponsXml}
${spellsXml}
${itemsXml}
${featsXml}
  <notes>${escapeXml(char.notes)}</notes>
  <backstory>${escapeXml(char.backstory)}</backstory>
</character>`;
}

export function exportCharacterCraftJson(
  char: Character,
  clock: Clock = systemClock
): string {
  return JSON.stringify(
    {
      format: 'character-craft-5.5e',
      exportedAt: clock.isoNow(),
      ...char,
    },
    null,
    2
  );
}

export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const SAMPLE_FC_CHARACTER_XML = `<?xml version="1.0" encoding="UTF-8"?>
<character>
  <name>Vespera Dawn</name>
  <race>Wood Elf</race>
  <background>Guide</background>
  <alignment>Neutral Good</alignment>
  <class>
    <name>Ranger</name>
    <subclass>Hunter</subclass>
    <level>4</level>
  </class>
  <abilities>12,18,14,10,16,10</abilities>
  <hpMax>36</hpMax>
  <hpCurrent>36</hpCurrent>
  <ac>16</ac>
  <speed>35</speed>
  <hd>10</hd>
  <saves>STR, DEX</saves>
  <weapon>
    <name>Longbow</name>
    <dmg1>1d8</dmg1>
    <damageType>Piercing</damageType>
    <range>150/600 ft</range>
    <property>Ammunition, Heavy, Two-Handed</property>
    <mastery>Slow</mastery>
  </weapon>
  <spell>
    <name>Hunter's Mark</name>
    <level>1</level>
    <school>D</school>
    <time>Bonus Action</time>
    <range>90 ft</range>
    <duration>Concentration, up to 1 hour</duration>
    <text>Deal an extra 1d6 Force damage to the marked quarry on each hit.</text>
    <roll>1d6</roll>
  </spell>
  <coins><cp>10</cp><sp>25</sp><ep>0</ep><gp>85</gp><pp>0</pp></coins>
  <notes>Sample imported from Fight Club 5e XML.</notes>
</character>`;

export const SAMPLE_FC_COMPENDIUM_XML = `<?xml version="1.0" encoding="UTF-8"?>
<compendium version="5">
  <spell>
    <name>Sunbeam Lantern</name>
    <level>2</level>
    <school>EV</school>
    <time>Action</time>
    <range>60 ft</range>
    <components>V, S</components>
    <duration>Concentration, up to 1 minute</duration>
    <text>Create a floating brass lantern shedding bright sunlight in a 20-ft radius. Undead take 2d6 Radiant damage when starting their turn inside.</text>
    <roll>2d6</roll>
  </spell>
  <item>
    <name>Gilded Wayfinder Compass</name>
    <type>Magic Item</type>
    <weight>0.5</weight>
    <value>250</value>
    <text>Requires attunement. Points toward the nearest ley-line crossing within 5 miles.</text>
  </item>
  <monster>
    <name>Cinder Stalker</name>
    <size>M</size>
    <type>Elemental</type>
    <cr>4</cr>
    <ac>15 (natural armor)</ac>
    <hp>68 (8d8+32)</hp>
    <speed>40 ft</speed>
    <str>16</str>
    <dex>17</dex>
    <con>18</con>
    <int>6</int>
    <wis>13</wis>
    <cha>8</cha>
    <save>Dex +5</save>
    <skill>Perception +3, Stealth +5</skill>
    <senses>Darkvision 60 ft</senses>
    <passive>13</passive>
    <languages>Ignan</languages>
    <trait>
      <name>Heated Body</name>
      <text>A creature that touches the stalker takes 1d6 fire damage.</text>
    </trait>
    <action>
      <name>Ember Claw</name>
      <text>Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 2d6 + 3 fire damage.</text>
      <attack>Ember Claw|+5|2d6+3</attack>
    </action>
    <description>A feline predator forged of banked coals and ash.</description>
  </monster>
</compendium>`;

export const SAMPLE_CC_CHARACTER_JSON = JSON.stringify(
  {
    format: 'character-craft-5.5e',
    name: 'Bramwell Ironfoot',
    species: 'Dwarf',
    className: 'Paladin',
    subclass: 'Oath of Devotion',
    background: 'Noble',
    alignment: 'Lawful Good',
    level: 5,
    hp: { current: 49, max: 49, temp: 0 },
    hitDice: { die: 10, current: 5, max: 5 },
    ac: { base: 18, addDex: false, dexCap: 0, bonus: 0, shield: 2 },
    baseSpeed: 30,
    abilities: { str: 18, dex: 10, con: 16, int: 10, wis: 12, cha: 16 },
    attacks: [
      {
        name: 'Warhammer',
        ability: 'str',
        proficient: true,
        damageDice: '1d8',
        damageType: 'Bludgeoning',
        range: '5 ft',
        properties: 'Versatile (1d10)',
        mastery: 'Push',
      },
    ],
    resources: [
      { name: 'Lay on Hands', current: 25, max: 25, recharge: 'Long', notes: 'Bonus Action pool.' },
      { name: 'Channel Divinity', current: 2, max: 2, recharge: 'Short' },
    ],
    spellcasting: {
      ability: 'cha',
      spells: [
        {
          name: 'Divine Smite',
          level: 1,
          school: 'Evocation',
          castingTime: 'Bonus Action',
          range: 'Self',
          components: 'V',
          duration: 'Instantaneous',
          damageFormula: '2d8',
          damageType: 'Radiant',
          description: 'Immediately after hitting with a melee weapon or Unarmed Strike, deal 2d8 Radiant damage (+1d8 vs Fiend/Undead).',
        },
      ],
    },
    coins: { cp: 0, sp: 12, ep: 0, gp: 160, pp: 1 },
    notes: 'Sample imported from Character Craft 5.5e JSON.',
  },
  null,
  2
);

export const SAMPLE_CC_COMPENDIUM_JSON = JSON.stringify(
  {
    format: 'character-craft-compendium',
    entries: [
      {
        name: 'Aegis of Dawn',
        category: 'Feats',
        subtitle: 'Homebrew Feat',
        summary: 'Once per Short Rest, reduce incoming Radiant or Fire damage by 1d10 + Proficiency Bonus as a Reaction.',
        source: 'Homebrew 5.5e',
        featureData: {
          name: 'Aegis of Dawn',
          source: 'Homebrew Feat',
          actionType: 'Reaction',
          description: 'Once per Short Rest, reduce incoming Radiant or Fire damage by 1d10 + PB.',
        },
      },
      {
        name: 'Emberglass Blade',
        category: 'Items',
        subtitle: 'Magic Weapon · Rare · Attunement',
        summary: 'Longsword dealing an extra 1d6 Fire damage on hits. Emits dim light in a 10-ft radius.',
        source: 'Homebrew 5.5e',
        itemData: {
          name: 'Emberglass Blade',
          category: 'Magic Item',
          qty: 1,
          weight: 3,
          value: 1200,
          equipped: false,
          requiresAttunement: true,
          attuned: false,
          notes: '+1d6 Fire damage on hit.',
        },
        attackData: {
          name: 'Emberglass Blade',
          ability: 'str',
          proficient: true,
          magicBonus: 1,
          damageDice: '1d8+1d6',
          damageType: 'Slashing/Fire',
          range: '5 ft',
          properties: 'Versatile (1d10)',
          mastery: 'Sap',
        },
      },
    ],
  },
  null,
  2
);
