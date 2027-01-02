import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Dices,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AbilityKey,
  AbilityScores,
  Character,
  ClassEntry,
  SkillKey,
} from '../types/dnd';
import {
  BACKGROUND_CATALOG_2024,
  CLASS_CATALOG_2024,
  lookupBackgroundCatalog,
  lookupClassCatalog,
  lookupSpeciesCatalog,
  SPECIES_CATALOG_2024,
} from '../data/catalog2024';
import {
  applyBackgroundBoosts,
  buildCharacterResourcesFromTemplates,
  collectCreationFeatures,
  computeCreationSkillAllowances,
  computeEffectiveSpeciesSenses,
  computeEffectiveSpeciesSpeed,
  computeStartingHp,
  formatMulticlassProficiencyGrant,
  formatPrimaryProficiencies,
  getPointBuyRemaining,
  getPointBuyTotal,
  getPrimaryClassSaves,
  getSkillLabel,
  POINT_BUY_BUDGET,
  POINT_BUY_MAX,
  POINT_BUY_MIN,
  rollAbilityScoreArray,
  STANDARD_ARRAY,
  type RolledAbilityResult,
} from '../engine/creation';
import {
  checkMulticlassPrerequisites,
  computeHitDicePools,
  createClassEntry,
  formatHitDiceSummary,
  getDefaultSpellcastingAbility,
  getEffectiveCasterLevel,
  getTotalClassLevel,
  getWarlockLevel,
  getWarlockPactMagic,
  syncCharacterClasses,
} from '../engine/multiclass';
import {
  ABILITIES,
  clamp,
  clampLevel,
  createEmptyCharacter,
  createEmptySpellSlots,
  formatMod,
  getAbilityMod,
  getProficiencyBonus,
  SKILLS,
  uid,
} from '../engine/rules';
import { Modal } from './Modal';
import { CharacterAvatar } from './GrimoireCrest';

const STEPS = [
  { id: 'basics', label: 'Basics' },
  { id: 'species', label: 'Species' },
  { id: 'background', label: 'Background' },
  { id: 'class', label: 'Class' },
  { id: 'abilities', label: 'Abilities' },
  { id: 'review', label: 'Review' },
] as const;

type StepId = (typeof STEPS)[number]['id'];
type AbilityMethod = 'standard' | 'point-buy' | 'roll' | 'manual';
type BoostMode = '2-1' | '1-1-1';

const PORTRAIT_PRESETS = [
  { label: 'Aldric', url: `${import.meta.env.BASE_URL}src/assets/images/portrait_aldric_1798141195175.jpg` },
  { label: 'Lyra', url: `${import.meta.env.BASE_URL}src/assets/images/portrait_lyra_1798141194889.jpg` },
  { label: 'Torin', url: `${import.meta.env.BASE_URL}src/assets/images/portrait_torin_1798141195029.jpg` },
];

const ALIGNMENTS = [
  'Lawful Good',
  'Neutral Good',
  'Chaotic Good',
  'Lawful Neutral',
  'True Neutral',
  'Chaotic Neutral',
  'Lawful Evil',
  'Neutral Evil',
  'Chaotic Evil',
];

const DEFAULT_BASE_SCORES: AbilityScores = {
  str: 10,
  dex: 10,
  con: 10,
  int: 10,
  wis: 10,
  cha: 10,
};

const DEFAULT_STANDARD_ASSIGNMENTS: Record<AbilityKey, number | null> = {
  str: 15,
  dex: 13,
  con: 14,
  int: 10,
  wis: 12,
  cha: 8,
};

const ABILITY_SHORT: Record<AbilityKey, string> = {
  str: 'STR',
  dex: 'DEX',
  con: 'CON',
  int: 'INT',
  wis: 'WIS',
  cha: 'CHA',
};

function formatBreakdownPlain(r: RolledAbilityResult): string {
  return r.rolls
    .map((v, i) => (r.keptIndices.includes(i) ? String(v) : `(${v})`))
    .join(', ');
}

export function CharacterWizardModal({
  open,
  onClose,
  onCreate,
  onSwitchToQuickEdit,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (character: Character) => void;
  onSwitchToQuickEdit: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);

  // Step 1: Basics
  const [name, setName] = useState('');
  const [portraitUrl, setPortraitUrl] = useState('');
  const [alignment, setAlignment] = useState('Neutral Good');

  // Step 2: Species
  const [speciesSearch, setSpeciesSearch] = useState('');
  const [speciesName, setSpeciesName] = useState('Human');
  const [size, setSize] = useState<'Small' | 'Medium'>('Medium');
  const [lineageName, setLineageName] = useState('');

  // Step 3: Background
  const [useCustomBackground, setUseCustomBackground] = useState(false);
  const [backgroundName, setBackgroundName] = useState('Soldier');
  const [customBgName, setCustomBgName] = useState('');
  const [customBgTool, setCustomBgTool] = useState('');
  const [customOriginFeat, setCustomOriginFeat] = useState('Alert');
  const [customBgAbilities, setCustomBgAbilities] = useState<AbilityKey[]>(['str', 'dex', 'con']);
  const [customBgSkills, setCustomBgSkills] = useState<SkillKey[]>(['athletics', 'perception']);
  const [boostMode, setBoostMode] = useState<BoostMode>('2-1');
  const [plusTwoAbility, setPlusTwoAbility] = useState<AbilityKey>('str');
  const [plusOneAbility, setPlusOneAbility] = useState<AbilityKey>('con');

  // Step 4: Class & Multiclass
  const [classes, setClasses] = useState<ClassEntry[]>([createClassEntry('Fighter', 1)]);
  const [classSearch, setClassSearch] = useState('');

  // Step 5: Abilities & Skills
  const [abilityMethod, setAbilityMethod] = useState<AbilityMethod>('standard');
  const [standardAssign, setStandardAssign] = useState<Record<AbilityKey, number | null>>(
    DEFAULT_STANDARD_ASSIGNMENTS
  );
  const [pointBuyScores, setPointBuyScores] = useState<AbilityScores>({
    str: 14,
    dex: 13,
    con: 14,
    int: 10,
    wis: 12,
    cha: 8,
  });
  const [manualScores, setManualScores] = useState<AbilityScores>({ ...DEFAULT_BASE_SCORES });
  const [rolledArray, setRolledArray] = useState<RolledAbilityResult[]>([]);
  const [rolledAssign, setRolledAssign] = useState<Record<AbilityKey, number | null>>({
    str: null,
    dex: null,
    con: null,
    int: null,
    wis: null,
    cha: null,
  });
  const [selectedSkills, setSelectedSkills] = useState<SkillKey[]>([]);

  // Step 6: Features & HP Review
  const [featureOverrides, setFeatureOverrides] = useState<Record<string, boolean>>({});
  const [hpMode, setHpMode] = useState<'average' | 'max-all' | 'custom'>('average');
  const [customHp, setCustomHp] = useState<number>(12);

  useEffect(() => {
    if (!open) return;
    setStepIndex(0);
    setName('');
    setPortraitUrl('');
    setAlignment('Neutral Good');
    setSpeciesSearch('');
    setSpeciesName('Human');
    setSize('Medium');
    setLineageName('');
    setUseCustomBackground(false);
    setBackgroundName('Soldier');
    setCustomBgName('');
    setCustomBgTool('');
    setCustomOriginFeat('Alert');
    setCustomBgAbilities(['str', 'dex', 'con']);
    setCustomBgSkills(['athletics', 'perception']);
    setBoostMode('2-1');
    setPlusTwoAbility('str');
    setPlusOneAbility('con');
    setClasses([createClassEntry('Fighter', 1)]);
    setClassSearch('');
    setAbilityMethod('standard');
    setStandardAssign({ ...DEFAULT_STANDARD_ASSIGNMENTS });
    setPointBuyScores({ str: 14, dex: 13, con: 14, int: 10, wis: 12, cha: 8 });
    setManualScores({ ...DEFAULT_BASE_SCORES });
    setRolledArray([]);
    setRolledAssign({ str: null, dex: null, con: null, int: null, wis: null, cha: null });
    setSelectedSkills([]);
    setFeatureOverrides({});
    setHpMode('average');
    setCustomHp(12);
  }, [open]);

  const currentStep: StepId = STEPS[stepIndex].id;
  const totalLevel = getTotalClassLevel(classes);
  const pb = getProficiencyBonus(totalLevel);

  const speciesCatalog = useMemo(() => lookupSpeciesCatalog(speciesName), [speciesName]);
  const bgCatalog = useMemo(
    () => (useCustomBackground ? undefined : lookupBackgroundCatalog(backgroundName)),
    [useCustomBackground, backgroundName]
  );

  // Ensure size & lineage stay valid when changing species
  useEffect(() => {
    if (!speciesCatalog) return;
    if (!speciesCatalog.sizeOptions.includes(size)) {
      setSize(speciesCatalog.sizeOptions[0]);
    }
    if (speciesCatalog.lineages && speciesCatalog.lineages.length > 0) {
      if (!speciesCatalog.lineages.some((l) => l.name === lineageName)) {
        setLineageName(speciesCatalog.lineages[0].name);
      }
    } else if (lineageName) {
      setLineageName('');
    }
  }, [speciesCatalog, size, lineageName]);

  const allowedBoostAbilities: AbilityKey[] = useMemo(
    () => (useCustomBackground ? customBgAbilities : bgCatalog?.abilities ?? ['str', 'dex', 'con']),
    [useCustomBackground, customBgAbilities, bgCatalog]
  );

  // Keep +2 / +1 inside allowed background abilities
  useEffect(() => {
    if (!allowedBoostAbilities.includes(plusTwoAbility)) {
      setPlusTwoAbility(allowedBoostAbilities[0] ?? 'str');
    }
    if (!allowedBoostAbilities.includes(plusOneAbility) || plusOneAbility === plusTwoAbility) {
      const next = allowedBoostAbilities.find((a) => a !== plusTwoAbility) ?? allowedBoostAbilities[0] ?? 'con';
      setPlusOneAbility(next);
    }
  }, [allowedBoostAbilities, plusTwoAbility, plusOneAbility]);

  const backgroundBoosts = useMemo<Partial<Record<AbilityKey, number>>>(() => {
    const out: Partial<Record<AbilityKey, number>> = {};
    if (boostMode === '1-1-1') {
      for (const a of allowedBoostAbilities.slice(0, 3)) out[a] = 1;
    } else {
      out[plusTwoAbility] = 2;
      if (plusOneAbility !== plusTwoAbility) out[plusOneAbility] = 1;
    }
    return out;
  }, [boostMode, allowedBoostAbilities, plusTwoAbility, plusOneAbility]);

  const baseScores: AbilityScores = useMemo(() => {
    if (abilityMethod === 'standard') {
      return {
        str: standardAssign.str ?? 10,
        dex: standardAssign.dex ?? 10,
        con: standardAssign.con ?? 10,
        int: standardAssign.int ?? 10,
        wis: standardAssign.wis ?? 10,
        cha: standardAssign.cha ?? 10,
      };
    }
    if (abilityMethod === 'point-buy') return pointBuyScores;
    if (abilityMethod === 'roll') {
      const pick = (k: AbilityKey) => {
        const idx = rolledAssign[k];
        return idx !== null && rolledArray[idx] ? rolledArray[idx].total : 10;
      };
      return {
        str: pick('str'),
        dex: pick('dex'),
        con: pick('con'),
        int: pick('int'),
        wis: pick('wis'),
        cha: pick('cha'),
      };
    }
    return manualScores;
  }, [abilityMethod, standardAssign, pointBuyScores, rolledAssign, rolledArray, manualScores]);

  const finalScores = useMemo(
    () => applyBackgroundBoosts(baseScores, backgroundBoosts),
    [baseScores, backgroundBoosts]
  );

  const conMod = getAbilityMod(finalScores.con);
  const pointBuyUsed = getPointBuyTotal(pointBuyScores);
  const pointBuyLeft = getPointBuyRemaining(pointBuyScores);

  const backgroundSkills: SkillKey[] = useMemo(
    () => (useCustomBackground ? customBgSkills : bgCatalog ? [...bgCatalog.skills] : []),
    [useCustomBackground, customBgSkills, bgCatalog]
  );

  const effectiveBackgroundName = useCustomBackground
    ? customBgName.trim() || 'Custom Background'
    : backgroundName;

  const effectiveOriginFeatName = useCustomBackground
    ? customOriginFeat.trim() || 'Alert'
    : bgCatalog?.originFeat ?? '';

  const skillAllowances = useMemo(
    () => computeCreationSkillAllowances(classes, speciesName),
    [classes, speciesName]
  );
  const totalSkillPicksAllowed = skillAllowances.reduce((s, a) => s + a.count, 0);

  const allowedClassSkillPool = useMemo(() => {
    const anyAllowed = skillAllowances.some((a) => a.choices === 'any');
    if (anyAllowed) return new Set<SkillKey>(SKILLS.map((s) => s.key));
    const set = new Set<SkillKey>();
    for (const a of skillAllowances) {
      if (Array.isArray(a.choices)) a.choices.forEach((sk) => set.add(sk));
    }
    return set;
  }, [skillAllowances]);

  const effectiveSpeed = computeEffectiveSpeciesSpeed(speciesName, lineageName);
  const effectiveSenses = computeEffectiveSpeciesSenses(speciesName, lineageName);
  const previewPools = computeHitDicePools(classes);
  const effectiveCasterLevel = getEffectiveCasterLevel(classes);
  const warlockLevel = getWarlockLevel(classes);
  const pactMagic = getWarlockPactMagic(warlockLevel);
  const prereqWarnings = checkMulticlassPrerequisites(classes, finalScores);
  const primarySaves = getPrimaryClassSaves(classes[0]?.name ?? 'Fighter');

  const featureCandidates = useMemo(
    () =>
      collectCreationFeatures({
        classes,
        speciesName,
        lineageName: lineageName || undefined,
        backgroundName: effectiveBackgroundName,
        originFeatName: useCustomBackground ? effectiveOriginFeatName : undefined,
      }),
    [classes, speciesName, lineageName, effectiveBackgroundName, useCustomBackground, effectiveOriginFeatName]
  );

  const selectedFeatureKeys = useMemo(() => {
    const set = new Set<string>();
    for (const c of featureCandidates) {
      const checked = featureOverrides[c.key] ?? true;
      if (checked) set.add(c.key);
    }
    return set;
  }, [featureCandidates, featureOverrides]);

  const averageHp = computeStartingHp(classes, conMod, speciesName, effectiveOriginFeatName, 'average');
  const maxAllHp = computeStartingHp(classes, conMod, speciesName, effectiveOriginFeatName, 'max-all');
  const finalHp = hpMode === 'custom' ? Math.max(1, customHp || 1) : hpMode === 'max-all' ? maxAllHp : averageHp;

  const filteredSpecies = useMemo(() => {
    const q = speciesSearch.trim().toLowerCase();
    return q
      ? SPECIES_CATALOG_2024.filter(
          (s) => s.name.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q)
        )
      : SPECIES_CATALOG_2024;
  }, [speciesSearch]);

  const filteredClasses = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    return q
      ? CLASS_CATALOG_2024.filter(
          (c) => c.name.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q)
        )
      : CLASS_CATALOG_2024;
  }, [classSearch]);

  const setTotalLevelSimple = (nextLevel: number) => {
    const lvl = clampLevel(nextLevel);
    setClasses((prev) => {
      if (prev.length === 1) {
        return [{ ...prev[0], level: lvl }];
      }
      const otherLevels = prev.slice(1).reduce((s, c) => s + c.level, 0);
      const firstLvl = clamp(lvl - otherLevels, 1, 20);
      return [{ ...prev[0], level: firstLvl }, ...prev.slice(1)];
    });
  };

  const selectPrimaryClass = (className: string) => {
    const cat = lookupClassCatalog(className);
    if (!cat) return;
    setClasses((prev) => {
      const rest = prev.slice(1).filter((c) => c.name.toLowerCase() !== className.toLowerCase());
      const firstLvl = prev[0]?.level ?? 1;
      return [
        {
          id: prev[0]?.id ?? uid('cls'),
          name: cat.name,
          subclass: '',
          level: firstLvl,
          hitDie: cat.hitDie,
          spellcastingAbility: cat.spellcastingAbility,
        },
        ...rest,
      ];
    });
    setSelectedSkills([]);
  };

  const addMulticlassRow = () => {
    const used = new Set(classes.map((c) => c.name.toLowerCase()));
    const next = CLASS_CATALOG_2024.find((c) => !used.has(c.name.toLowerCase()));
    if (!next) return;
    setClasses((prev) => [...prev, createClassEntry(next.name, 1)]);
  };

  const updateClassRow = (id: string, patch: Partial<ClassEntry>) => {
    setClasses((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, ...patch };
        if (patch.name !== undefined) {
          const cat = lookupClassCatalog(patch.name);
          if (cat) {
            next.hitDie = cat.hitDie;
            next.spellcastingAbility = cat.spellcastingAbility;
            next.subclass = '';
          }
        }
        return next;
      })
    );
  };

  const removeClassRow = (id: string) => {
    setClasses((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c.id !== id)));
  };

  const handleRollArray = () => {
    const rolled = rollAbilityScoreArray();
    setRolledArray(rolled);
    setRolledAssign({
      str: 0,
      dex: 1,
      con: 2,
      int: 3,
      wis: 4,
      cha: 5,
    });
  };

  const toggleSkill = (key: SkillKey) => {
    if (backgroundSkills.includes(key)) return;
    setSelectedSkills((prev) => {
      if (prev.includes(key)) return prev.filter((s) => s !== key);
      if (prev.length >= totalSkillPicksAllowed) return prev;
      return [...prev, key];
    });
  };

  const toggleCustomBgAbility = (key: AbilityKey) => {
    setCustomBgAbilities((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((a) => a !== key) : prev;
      }
      if (prev.length >= 3) return [...prev.slice(1), key];
      return [...prev, key];
    });
  };

  const toggleCustomBgSkill = (key: SkillKey) => {
    setCustomBgSkills((prev) => {
      if (prev.includes(key)) return prev.filter((s) => s !== key);
      if (prev.length >= 2) return [prev[1], key];
      return [...prev, key];
    });
  };

  const handleCreate = () => {
    const cleanName = name.trim() || 'New Adventurer';
    const skillsMap = SKILLS.reduce((acc, s) => {
      acc[s.key] =
        backgroundSkills.includes(s.key) || selectedSkills.includes(s.key)
          ? 'proficient'
          : 'none';
      return acc;
    }, {} as Character['skills']);

    const features = featureCandidates
      .filter((c) => selectedFeatureKeys.has(c.key))
      .map((c) => ({ id: uid('feat'), ...c.feature }));

    const resources = buildCharacterResourcesFromTemplates(
      featureCandidates,
      selectedFeatureKeys,
      totalLevel,
      finalScores
    );

    const spellAbility =
      classes.map((c) => getDefaultSpellcastingAbility(c)).find(Boolean) ?? 'int';

    const mcProfGrants = classes
      .slice(1)
      .map((c) => formatMulticlassProficiencyGrant(c.name))
      .filter(Boolean) as string[];

    const baseProf = formatPrimaryProficiencies(
      classes[0]?.name ?? 'Fighter',
      useCustomBackground ? customBgTool : bgCatalog?.tool
    );
    const proficiencies = [baseProf, ...mcProfGrants].filter(Boolean).join('; ');

    const speciesDisplay = lineageName ? `${speciesName} (${lineageName})` : speciesName;
    const baseCharacter = createEmptyCharacter({
      name: cleanName,
      portraitUrl: portraitUrl.trim() || undefined,
      species: speciesDisplay,
      background: effectiveBackgroundName,
      alignment,
      hp: { current: finalHp, max: finalHp, temp: 0 },
      baseSpeed: effectiveSpeed,
      abilities: finalScores,
      saves: primarySaves,
      skills: skillsMap,
      senses: effectiveSenses,
      proficiencies,
      features,
      resources,
      spellcasting: {
        ability: spellAbility,
        slots: createEmptySpellSlots(),
        pactMagic: { level: 1, current: 0, max: 0 },
        concentratingSpellId: null,
        spells: [],
      },
      notes: `Size: ${size} · Ability Method: ${abilityMethod}`,
    });

    const synced = syncCharacterClasses(baseCharacter, classes, {
      autoApplySpellSlots: true,
    });
    onCreate(synced);
    onClose();
  };

  const canGoNext = stepIndex < STEPS.length - 1;
  const pointBuyOver = abilityMethod === 'point-buy' && pointBuyLeft < 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Guided Character Creator"
      subtitle={`Step ${stepIndex + 1} of ${STEPS.length}: ${STEPS[stepIndex].label} · Total Lvl ${totalLevel} · PB +${pb}`}
      maxWidth="max-w-3xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onSwitchToQuickEdit}
            className="text-xs font-medium text-[var(--primary)] hover:underline px-2 py-2"
          >
            Switch to Quick Edit
          </button>
          <div className="flex items-center gap-2">
            {stepIndex > 0 ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="codex-btn-ghost px-3.5 py-2 text-sm inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
            ) : (
              <button type="button" onClick={onClose} className="codex-btn-ghost px-3.5 py-2 text-sm">
                Cancel
              </button>
            )}
            {canGoNext ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}
                className="codex-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={pointBuyOver}
                onClick={handleCreate}
                className="codex-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <Sparkles className="w-4 h-4" /> Create Character
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Stepper Bar */}
        <nav
          aria-label="Character creation steps"
          className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pb-3 border-b border-[var(--border)]"
        >
          {STEPS.map((s, idx) => {
            const active = idx === stepIndex;
            const visited = idx < stepIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                className={`min-h-[38px] px-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)] font-semibold'
                    : visited
                      ? 'bg-[var(--primary)]/12 text-[var(--primary)] hover:bg-[var(--primary)]/20'
                      : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]'
                }`}
              >
                <span className="font-mono text-[10px] opacity-80">{idx + 1}</span>
                <span>{s.label}</span>
              </button>
            );
          })}
        </nav>

        {/* STEP 1: BASICS */}
        {currentStep === 'basics' && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <CharacterAvatar
                name={name || 'Hero'}
                portraitUrl={portraitUrl}
                sizeClass="w-16 h-16"
              />
              <div className="flex-1 space-y-2">
                <label className="block text-xs text-[var(--muted)]">Portrait URL (optional)</label>
                <input
                  type="text"
                  value={portraitUrl}
                  onChange={(e) => setPortraitUrl(e.target.value)}
                  placeholder="Leave blank for monogram crest"
                  className="codex-input w-full px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[var(--muted)]">Presets:</span>
                  {PORTRAIT_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setPortraitUrl(p.url)}
                      className="text-[var(--primary)] hover:underline"
                    >
                      {p.label}
                    </button>
                  ))}
                  {portraitUrl && (
                    <button
                      type="button"
                      onClick={() => setPortraitUrl('')}
                      className="text-[var(--muted)] hover:text-[var(--text)]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block sm:col-span-2">
                <span className="text-xs text-[var(--muted)]">Character Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Sera Vale"
                  aria-label="Character Name"
                  className="codex-input w-full px-3 py-2 text-sm mt-1"
                />
              </label>

              <label className="block">
                <span className="text-xs text-[var(--muted)]">Alignment</span>
                <select
                  value={alignment}
                  onChange={(e) => setAlignment(e.target.value)}
                  className="codex-input w-full px-3 py-2 text-sm mt-1"
                >
                  {ALIGNMENTS.map((al) => (
                    <option key={al} value={al}>
                      {al}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs text-[var(--muted)]">Starting Level (1–20)</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={totalLevel}
                  onChange={(e) => setTotalLevelSimple(Number(e.target.value) || 1)}
                  aria-label="Starting Level"
                  className="codex-input w-full px-3 py-2 font-mono text-sm mt-1 tabular-nums"
                />
              </label>
            </div>

            <p className="text-xs text-[var(--muted)]">
              Starting above Level 1 automatically unlocks matching class features, species traits
              (levels 3 and 5), and multiclass spell slots in later steps.
            </p>
          </div>
        )}

        {/* STEP 2: SPECIES */}
        {currentStep === 'species' && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={speciesSearch}
                onChange={(e) => setSpeciesSearch(e.target.value)}
                placeholder="Search 10 PHB 2024 species..."
                className="codex-input w-full pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {filteredSpecies.map((sp) => {
                const selected = sp.name === speciesName;
                return (
                  <button
                    key={sp.name}
                    type="button"
                    onClick={() => setSpeciesName(sp.name)}
                    className={`text-left p-3 rounded-xl border transition-colors ${
                      selected
                        ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                        : 'border-[var(--border)] bg-[var(--elevated)]/40 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm text-[var(--text)]">{sp.name}</span>
                      {selected && <Check className="w-4 h-4 text-[var(--primary)] shrink-0" />}
                    </div>
                    <p className="font-mono text-[11px] text-[var(--muted)] mt-0.5 tabular-nums">
                      {sp.sizeOptions.join(' / ')} · {sp.baseSpeed} ft · {sp.senses}
                    </p>
                    <p className="text-xs text-[var(--muted)] mt-1 line-clamp-2">{sp.summary}</p>
                  </button>
                );
              })}
            </div>

            {speciesCatalog && (
              <div className="codex-elevated p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text)]">
                      {speciesCatalog.name} Details
                    </h3>
                    <p className="text-xs text-[var(--muted)] font-mono tabular-nums">
                      Speed {effectiveSpeed} ft · {effectiveSenses}
                    </p>
                  </div>

                  {speciesCatalog.sizeOptions.length > 1 && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-[var(--muted)]">Size:</span>
                      {speciesCatalog.sizeOptions.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSize(opt)}
                          className={`min-h-[32px] px-2.5 rounded-lg border transition-colors ${
                            size === opt
                              ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-medium'
                              : 'border-[var(--border)] text-[var(--muted)]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {speciesCatalog.lineages && speciesCatalog.lineages.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs text-[var(--muted)]">Lineage / Ancestry</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {speciesCatalog.lineages.map((lin) => {
                        const active = lin.name === lineageName;
                        return (
                          <button
                            key={lin.name}
                            type="button"
                            onClick={() => setLineageName(lin.name)}
                            className={`text-left p-2.5 rounded-lg border text-xs transition-colors ${
                              active
                                ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--text)]'
                                : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'
                            }`}
                          >
                            <div className="font-medium text-[var(--text)]">{lin.name}</div>
                            <div className="mt-0.5 text-[11px] text-[var(--muted)]">{lin.summary}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 pt-1 border-t border-[var(--border)]">
                  <span className="text-xs text-[var(--muted)]">
                    Traits Unlocked at Level {totalLevel}
                  </span>
                  {speciesCatalog.traits.map((t) => {
                    const locked = t.level > totalLevel;
                    return (
                      <div
                        key={t.name}
                        className={`text-xs ${locked ? 'opacity-45' : 'text-[var(--text)]'}`}
                      >
                        <span className="font-medium">{t.name}</span>{' '}
                        <span className="font-mono text-[11px] text-[var(--muted)]">
                          · L{t.level} · {t.actionType}
                          {locked ? ' (unlocks later)' : ''}
                        </span>
                        <p className="text-[11px] text-[var(--muted)] mt-0.5">{t.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: BACKGROUND */}
        {currentStep === 'background' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[var(--muted)]">
                In D&amp;D 2024, your Background grants ability boosts (+2/+1 or +1/+1/+1), 2 skills,
                1 tool, and an Origin Feat.
              </p>
              <button
                type="button"
                onClick={() => setUseCustomBackground((v) => !v)}
                className="codex-btn-ghost px-3 py-1.5 text-xs whitespace-nowrap"
              >
                {useCustomBackground ? 'Use PHB List' : 'Custom Background'}
              </button>
            </div>

            {!useCustomBackground ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {BACKGROUND_CATALOG_2024.map((bg) => {
                  const selected = bg.name === backgroundName;
                  return (
                    <button
                      key={bg.name}
                      type="button"
                      onClick={() => setBackgroundName(bg.name)}
                      className={`text-left p-2.5 rounded-xl border transition-colors ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                          : 'border-[var(--border)] bg-[var(--elevated)]/40 hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm text-[var(--text)]">{bg.name}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-[var(--primary)]" />}
                      </div>
                      <p className="font-mono text-[11px] text-[var(--muted)] mt-0.5">
                        {bg.abilities.map((a) => ABILITY_SHORT[a]).join(' / ')} · {bg.originFeat}
                      </p>
                      <p className="text-[11px] text-[var(--muted)] mt-0.5">
                        {bg.skills.map(getSkillLabel).join(', ')} · {bg.tool}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="codex-elevated p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block">
                    <span className="text-xs text-[var(--muted)]">Background Name</span>
                    <input
                      type="text"
                      value={customBgName}
                      onChange={(e) => setCustomBgName(e.target.value)}
                      placeholder="e.g., Outrider"
                      className="codex-input w-full px-3 py-1.5 text-sm mt-1"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[var(--muted)]">Tool Proficiency</span>
                    <input
                      type="text"
                      value={customBgTool}
                      onChange={(e) => setCustomBgTool(e.target.value)}
                      placeholder="e.g., Cartographer's Tools"
                      className="codex-input w-full px-3 py-1.5 text-sm mt-1"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[var(--muted)]">Origin Feat</span>
                    <input
                      type="text"
                      value={customOriginFeat}
                      onChange={(e) => setCustomOriginFeat(e.target.value)}
                      placeholder="e.g., Alert, Tough"
                      className="codex-input w-full px-3 py-1.5 text-sm mt-1"
                    />
                  </label>
                </div>

                <div>
                  <span className="text-xs text-[var(--muted)]">Eligible Abilities (pick 3)</span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {ABILITIES.map(({ key, short }) => {
                      const active = customBgAbilities.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleCustomBgAbility(key)}
                          className={`min-h-[34px] px-3 rounded-lg border font-mono text-xs ${
                            active
                              ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-semibold'
                              : 'border-[var(--border)] text-[var(--muted)]'
                          }`}
                        >
                          {short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-xs text-[var(--muted)]">Granted Skills (pick 2)</span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5 max-h-28 overflow-y-auto">
                    {SKILLS.map((s) => {
                      const active = customBgSkills.includes(s.key);
                      return (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => toggleCustomBgSkill(s.key)}
                          className={`px-2.5 py-1 rounded-lg border text-xs ${
                            active
                              ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-medium'
                              : 'border-[var(--border)] text-[var(--muted)]'
                          }`}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Ability Score Boosts */}
            <div className="codex-elevated p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text)]">
                    Background Ability Boosts
                  </h3>
                  <p className="text-xs text-[var(--muted)]">
                    {allowedBoostAbilities.map((a) => ABILITY_SHORT[a]).join(' · ')}
                  </p>
                </div>
                <div className="flex rounded-lg border border-[var(--border)] overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setBoostMode('2-1')}
                    className={`px-3 py-1.5 ${
                      boostMode === '2-1'
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)] font-semibold'
                        : 'text-[var(--muted)]'
                    }`}
                  >
                    +2 / +1
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoostMode('1-1-1')}
                    className={`px-3 py-1.5 ${
                      boostMode === '1-1-1'
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)] font-semibold'
                        : 'text-[var(--muted)]'
                    }`}
                  >
                    +1 / +1 / +1
                  </button>
                </div>
              </div>

              {boostMode === '2-1' ? (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs text-[var(--muted)]">+2 Bonus</span>
                    <select
                      value={plusTwoAbility}
                      onChange={(e) => setPlusTwoAbility(e.target.value as AbilityKey)}
                      className="codex-input w-full px-3 py-2 font-mono text-sm mt-1"
                    >
                      {allowedBoostAbilities.map((a) => (
                        <option key={a} value={a}>
                          {ABILITY_SHORT[a]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs text-[var(--muted)]">+1 Bonus</span>
                    <select
                      value={plusOneAbility}
                      onChange={(e) => setPlusOneAbility(e.target.value as AbilityKey)}
                      className="codex-input w-full px-3 py-2 font-mono text-sm mt-1"
                    >
                      {allowedBoostAbilities
                        .filter((a) => a !== plusTwoAbility)
                        .map((a) => (
                          <option key={a} value={a}>
                            {ABILITY_SHORT[a]}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              ) : (
                <p className="text-xs text-[var(--text)] font-mono">
                  {allowedBoostAbilities
                    .slice(0, 3)
                    .map((a) => `${ABILITY_SHORT[a]} +1`)
                    .join(' · ')}
                </p>
              )}

              {!useCustomBackground && bgCatalog && (
                <p className="text-xs text-[var(--muted)] pt-2 border-t border-[var(--border)]">
                  Origin Feat: <strong className="text-[var(--text)]">{bgCatalog.originFeat}</strong>{' '}
                  — {bgCatalog.originFeatSummary}
                </p>
              )}
            </div>
          </div>
        )}

        {/* STEP 4: CLASS & MULTICLASS */}
        {currentStep === 'class' && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={classSearch}
                onChange={(e) => setClassSearch(e.target.value)}
                placeholder="Choose primary class (12 PHB 2024 classes)..."
                className="codex-input w-full pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {filteredClasses.map((cls) => {
                const selected = classes[0]?.name === cls.name;
                return (
                  <button
                    key={cls.name}
                    type="button"
                    onClick={() => selectPrimaryClass(cls.name)}
                    className={`text-left p-2.5 rounded-xl border transition-colors ${
                      selected
                        ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                        : 'border-[var(--border)] bg-[var(--elevated)]/40 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm text-[var(--text)]">{cls.name}</span>
                      <span className="font-mono text-[11px] text-[var(--muted)]">d{cls.hitDie}</span>
                    </div>
                    <p className="font-mono text-[11px] text-[var(--muted)] mt-0.5">
                      {cls.primaryAbilities} · {cls.saves.map((s) => ABILITY_SHORT[s]).join('/')}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Class Rows */}
            <section className="codex-elevated p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text)]">
                    Selected Class{classes.length > 1 ? 'es' : ''}
                  </h3>
                  <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                    Total Lvl {totalLevel} · PB +{pb} · Hit Dice {formatHitDiceSummary(previewPools)}
                    {effectiveCasterLevel > 0 ? ` · Caster Lvl ${effectiveCasterLevel}` : ''}
                    {pactMagic.max > 0 ? ` · Pact ${pactMagic.max}×L${pactMagic.level}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addMulticlassRow}
                  className="codex-btn-ghost px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Multiclass
                </button>
              </div>

              {classes.map((cls, idx) => {
                const cat = lookupClassCatalog(cls.name);
                return (
                  <div
                    key={cls.id}
                    className="space-y-2 pb-3 border-b border-[var(--border)] last:border-b-0 last:pb-0"
                  >
                    <div className="grid grid-cols-12 gap-2 items-end">
                      <label className="col-span-5 sm:col-span-4 block">
                        <span className="text-[11px] text-[var(--muted)]">
                          {idx === 0 ? 'Primary Class (Saves)' : `Multiclass ${idx}`}
                        </span>
                        <select
                          value={cls.name}
                          onChange={(e) => updateClassRow(cls.id, { name: e.target.value })}
                          className="codex-input w-full px-2.5 py-1.5 text-sm mt-1"
                        >
                          {CLASS_CATALOG_2024.map((c) => (
                            <option key={c.name} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="col-span-3 sm:col-span-2 block">
                        <span className="text-[11px] text-[var(--muted)]">Level</span>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={cls.level}
                          onChange={(e) =>
                            updateClassRow(cls.id, {
                              level: clampLevel(Number(e.target.value) || 1),
                            })
                          }
                          aria-label={`${cls.name} level`}
                          className="codex-input w-full px-2 py-1.5 font-mono text-sm mt-1 tabular-nums"
                        />
                      </label>

                      <label className="col-span-4 sm:col-span-5 block">
                        <span className="text-[11px] text-[var(--muted)]">
                          Subclass {cls.level >= 3 ? '(L3+)' : '(optional until L3)'}
                        </span>
                        <input
                          type="text"
                          value={cls.subclass}
                          onChange={(e) => updateClassRow(cls.id, { subclass: e.target.value })}
                          placeholder={cat?.suggestedSubclasses[0] ?? 'Optional'}
                          className="codex-input w-full px-2.5 py-1.5 text-sm mt-1"
                        />
                      </label>

                      <div className="col-span-12 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={classes.length <= 1}
                          aria-label={`Remove ${cls.name}`}
                          onClick={() => removeClassRow(cls.id)}
                          className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--crimson)] disabled:opacity-25"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {cat && cls.level >= 3 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="text-[var(--muted)]">Suggested:</span>
                        {cat.suggestedSubclasses.map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => updateClassRow(cls.id, { subclass: sc })}
                            className={`px-2 py-0.5 rounded border transition-colors ${
                              cls.subclass === sc
                                ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary)]/10'
                                : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'
                            }`}
                          >
                            {sc}
                          </button>
                        ))}
                      </div>
                    )}

                    {cat && (
                      <p className="text-[11px] text-[var(--muted)]">
                        {idx === 0
                          ? `Training: ${cat.armorTraining} · ${cat.weaponTraining} · ${cat.skillCount} skills`
                          : `Multiclass grants: ${formatMulticlassProficiencyGrant(cat.name) ?? 'no extra armor/weapons'}${
                              cat.multiclass.skillCount > 0 ? ` · +${cat.multiclass.skillCount} skill` : ''
                            }`}
                      </p>
                    )}
                  </div>
                );
              })}

              {prereqWarnings.length > 0 && (
                <div className="pt-2 border-t border-[var(--border)] space-y-1 text-xs text-[var(--amber)]">
                  {prereqWarnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* STEP 5: ABILITIES & SKILLS */}
        {currentStep === 'abilities' && (
          <div className="space-y-4">
            {/* Method Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl border border-[var(--border)] bg-[var(--elevated)]/60 w-full sm:w-auto">
                {(
                  [
                    ['standard', 'Standard Array'],
                    ['point-buy', 'Point Buy'],
                    ['roll', 'Roll 4d6kh3'],
                    ['manual', 'Manual'],
                  ] as [AbilityMethod, string][]
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAbilityMethod(m)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      abilityMethod === m
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)] font-semibold'
                        : 'text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {abilityMethod === 'point-buy' && (
                <div
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    pointBuyLeft < 0 ? 'text-[var(--crimson)]' : 'text-[var(--primary)]'
                  }`}
                >
                  Points: {POINT_BUY_BUDGET - pointBuyUsed} / {POINT_BUY_BUDGET} left
                </div>
              )}

              {abilityMethod === 'roll' && (
                <button
                  type="button"
                  onClick={handleRollArray}
                  className="codex-btn-ghost px-3 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  <Dices className="w-3.5 h-3.5" />
                  {rolledArray.length > 0 ? 'Re-roll 4d6kh3' : 'Roll 6 Scores'}
                </button>
              )}
            </div>

            {pointBuyOver && (
              <p className="text-xs text-[var(--crimson)] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Point Buy exceeds 27 points. Lower a score
                before finalizing.
              </p>
            )}

            {abilityMethod === 'roll' && rolledArray.length > 0 && (
              <div className="codex-elevated p-3 flex flex-wrap gap-3 text-xs font-mono tabular-nums">
                {rolledArray.map((r, i) => (
                  <div key={i} className="text-[var(--muted)]">
                    <span className="text-[var(--text)] font-semibold">#{i + 1}: {r.total}</span>{' '}
                    <span className="text-[11px]">[{formatBreakdownPlain(r)}]</span>
                  </div>
                ))}
              </div>
            )}

            {/* 6 Ability Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {ABILITIES.map(({ key, label, short }) => {
                const boost = backgroundBoosts[key] ?? 0;
                const finalVal = finalScores[key];
                const mod = getAbilityMod(finalVal);
                return (
                  <div key={key} className="codex-elevated p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[var(--text)]">
                        {short}
                      </span>
                      <span className="text-[11px] text-[var(--muted)]">{label}</span>
                    </div>

                    {abilityMethod === 'standard' && (
                      <select
                        aria-label={`${label} base score`}
                        value={standardAssign[key] ?? ''}
                        onChange={(e) => {
                          const val = e.target.value ? Number(e.target.value) : null;
                          setStandardAssign((prev) => {
                            const next = { ...prev };
                            if (val !== null) {
                              for (const ab of ABILITIES) {
                                if (ab.key !== key && next[ab.key] === val) next[ab.key] = null;
                              }
                            }
                            next[key] = val;
                            return next;
                          });
                        }}
                        className="codex-input w-full px-2 py-1.5 font-mono text-sm tabular-nums"
                      >
                        <option value="">--</option>
                        {STANDARD_ARRAY.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    )}

                    {abilityMethod === 'point-buy' && (
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={pointBuyScores[key] <= POINT_BUY_MIN}
                          aria-label={`Decrease ${label}`}
                          onClick={() =>
                            setPointBuyScores((prev) => ({
                              ...prev,
                              [key]: Math.max(POINT_BUY_MIN, prev[key] - 1),
                            }))
                          }
                          className="codex-btn-ghost min-w-[34px] min-h-[34px] font-mono text-sm disabled:opacity-30"
                        >
                          -
                        </button>
                        <span className="font-mono text-base font-semibold tabular-nums">
                          {pointBuyScores[key]}
                        </span>
                        <button
                          type="button"
                          disabled={pointBuyScores[key] >= POINT_BUY_MAX}
                          aria-label={`Increase ${label}`}
                          onClick={() =>
                            setPointBuyScores((prev) => ({
                              ...prev,
                              [key]: Math.min(POINT_BUY_MAX, prev[key] + 1),
                            }))
                          }
                          className="codex-btn-ghost min-w-[34px] min-h-[34px] font-mono text-sm disabled:opacity-30"
                        >
                          +
                        </button>
                      </div>
                    )}

                    {abilityMethod === 'roll' && (
                      <select
                        aria-label={`${label} rolled score`}
                        value={rolledAssign[key] ?? ''}
                        onChange={(e) => {
                          const idx = e.target.value !== '' ? Number(e.target.value) : null;
                          setRolledAssign((prev) => {
                            const next = { ...prev };
                            if (idx !== null) {
                              for (const ab of ABILITIES) {
                                if (ab.key !== key && next[ab.key] === idx) next[ab.key] = null;
                              }
                            }
                            next[key] = idx;
                            return next;
                          });
                        }}
                        className="codex-input w-full px-2 py-1.5 font-mono text-sm tabular-nums"
                      >
                        <option value="">{rolledArray.length ? '--' : 'Roll first'}</option>
                        {rolledArray.map((r, i) => (
                          <option key={i} value={i}>
                            #{i + 1}: {r.total}
                          </option>
                        ))}
                      </select>
                    )}

                    {abilityMethod === 'manual' && (
                      <input
                        type="number"
                        min={3}
                        max={20}
                        aria-label={`${label} manual score`}
                        value={manualScores[key]}
                        onChange={(e) =>
                          setManualScores((prev) => ({
                            ...prev,
                            [key]: clamp(Number(e.target.value) || 3, 3, 20),
                          }))
                        }
                        className="codex-input w-full px-2 py-1.5 font-mono text-sm tabular-nums"
                      />
                    )}

                    <div className="flex items-center justify-between text-xs font-mono tabular-nums pt-1 border-t border-[var(--border)]">
                      <span className="text-[var(--muted)]">
                        {boost > 0 ? `${baseScores[key]} +${boost}` : `Base ${baseScores[key]}`}
                      </span>
                      <span className="text-[var(--text)] font-semibold">
                        {finalVal} ({formatMod(mod)})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Skill Proficiencies */}
            <section className="codex-elevated p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text)]">Skill Proficiencies</h3>
                  <p className="text-xs text-[var(--muted)]">
                    Background grants {backgroundSkills.map(getSkillLabel).join(' & ')}. Pick{' '}
                    <span className="font-mono text-[var(--primary)] font-semibold">
                      {selectedSkills.length} / {totalSkillPicksAllowed}
                    </span>{' '}
                    more ({skillAllowances.map((a) => `${a.source}: ${a.count}`).join(' · ')}).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {SKILLS.map((sk) => {
                  const fromBg = backgroundSkills.includes(sk.key);
                  const chosen = selectedSkills.includes(sk.key);
                  const inClassPool = allowedClassSkillPool.has(sk.key);
                  const disabled =
                    fromBg || (!chosen && selectedSkills.length >= totalSkillPicksAllowed);
                  return (
                    <button
                      key={sk.key}
                      type="button"
                      disabled={disabled && !inClassPool}
                      onClick={() => toggleSkill(sk.key)}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-left text-xs transition-colors flex items-center justify-between gap-1 ${
                        fromBg
                          ? 'border-[var(--primary)]/50 bg-[var(--primary)]/10 text-[var(--text)]'
                          : chosen
                            ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--text)] font-medium'
                            : inClassPool
                              ? 'border-[var(--border-strong)] text-[var(--text)] hover:border-[var(--primary)]'
                              : 'border-[var(--border)] text-[var(--muted)] opacity-60 hover:opacity-100'
                      }`}
                    >
                      <span className="truncate">{sk.label}</span>
                      <span className="font-mono text-[10px] text-[var(--muted)] shrink-0">
                        {fromBg ? 'BG' : chosen ? '✓' : ABILITY_SHORT[sk.ability]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* STEP 6: FEATURES & REVIEW */}
        {currentStep === 'review' && (
          <div className="space-y-4">
            {/* Summary Strip */}
            <section className="codex-elevated p-4 space-y-2">
              <div className="flex items-center gap-3">
                <CharacterAvatar name={name || 'New Adventurer'} portraitUrl={portraitUrl} sizeClass="w-12 h-12" />
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold text-[var(--text)] truncate">
                    {name.trim() || 'New Adventurer'}
                  </h3>
                  <p className="text-xs text-[var(--muted)] truncate">
                    {lineageName ? `${speciesName} (${lineageName})` : speciesName} ·{' '}
                    {classes.map((c) => `${c.name} ${c.level}${c.subclass ? ` (${c.subclass})` : ''}`).join(' / ')} ·{' '}
                    {effectiveBackgroundName}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border)] text-xs font-mono tabular-nums">
                <div>
                  <span className="text-[var(--muted)] block">Total Level</span>
                  <span className="text-[var(--text)] font-semibold">Lvl {totalLevel} (PB +{pb})</span>
                </div>
                <div>
                  <span className="text-[var(--muted)] block">Speed / Senses</span>
                  <span className="text-[var(--text)] font-semibold">{effectiveSpeed} ft</span>
                </div>
                <div>
                  <span className="text-[var(--muted)] block">Primary Saves</span>
                  <span className="text-[var(--text)] font-semibold">
                    {ABILITIES.filter((a) => primarySaves[a.key])
                      .map((a) => a.short)
                      .join(', ')}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--muted)] block">Spellcasting</span>
                  <span className="text-[var(--text)] font-semibold">
                    {effectiveCasterLevel > 0
                      ? `Caster L${effectiveCasterLevel}`
                      : pactMagic.max > 0
                        ? `Pact ${pactMagic.max}×L${pactMagic.level}`
                        : 'Non-caster'}
                  </span>
                </div>
              </div>
            </section>

            {/* Starting HP */}
            <section className="codex-elevated p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--text)]">Starting Hit Points</h3>
                <span className="font-mono text-base font-bold text-[var(--health)] tabular-nums">
                  {finalHp} HP
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setHpMode('average')}
                  className={`min-h-[34px] px-3 rounded-lg border ${
                    hpMode === 'average'
                      ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-medium'
                      : 'border-[var(--border)] text-[var(--muted)]'
                  }`}
                >
                  Average ({averageHp})
                </button>
                <button
                  type="button"
                  onClick={() => setHpMode('max-all')}
                  className={`min-h-[34px] px-3 rounded-lg border ${
                    hpMode === 'max-all'
                      ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-medium'
                      : 'border-[var(--border)] text-[var(--muted)]'
                  }`}
                >
                  Max All ({maxAllHp})
                </button>
                <label className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setHpMode('custom');
                      setCustomHp(averageHp);
                    }}
                    className={`min-h-[34px] px-3 rounded-lg border ${
                      hpMode === 'custom'
                        ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-medium'
                        : 'border-[var(--border)] text-[var(--muted)]'
                    }`}
                  >
                    Custom
                  </button>
                  {hpMode === 'custom' && (
                    <input
                      type="number"
                      min={1}
                      value={customHp}
                      onChange={(e) => setCustomHp(Math.max(1, Number(e.target.value) || 1))}
                      className="codex-input w-20 px-2 py-1.5 font-mono text-sm tabular-nums"
                    />
                  )}
                </label>
              </div>
            </section>

            {/* Unlocked Features Checklist */}
            <section className="codex-elevated p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--text)]">
                  Features to Add ({selectedFeatureKeys.size} / {featureCandidates.length})
                </h3>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {featureCandidates.map((c) => {
                  const checked = selectedFeatureKeys.has(c.key);
                  return (
                    <label
                      key={c.key}
                      className="flex items-start gap-2.5 p-2 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setFeatureOverrides((prev) => ({
                            ...prev,
                            [c.key]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-[var(--text)]">
                          {c.feature.name}{' '}
                          <span className="font-mono text-[11px] font-normal text-[var(--muted)]">
                            · {c.feature.source} · {c.feature.actionType}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--muted)] mt-0.5">
                          {c.feature.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </Modal>
  );
}
