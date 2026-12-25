import type { DiceRollResult, DiceTermResult, RollMode } from '../types/dnd';
import {
  defaultIdGenerator,
  mathRandomSource,
  systemClock,
  type Clock,
  type IdGenerator,
  type RandomSource,
} from './ports';
import { formatMod, getExhaustionD20Penalty } from './rules';

export interface DiceDependencies {
  rng?: RandomSource;
  clock?: Clock;
  idGenerator?: IdGenerator;
}

export interface RollOptions {
  label?: string;
  mode?: RollMode;
  exhaustionPenalty?: number;
  isD20Test?: boolean;
  deps?: DiceDependencies;
}

interface ParsedTerm {
  sign: 1 | -1;
  kind: 'dice' | 'flat';
  count?: number;
  sides?: number;
  keepType?: 'kh' | 'kl';
  keepCount?: number;
  value?: number;
  raw: string;
}

const MAX_DICE_COUNT = 200;
const MIN_DIE_SIDES = 2;
const MAX_DIE_SIDES = 1000;
const TERM_REGEX = /([+-])(?:(\d*)d(\d+)(?:(kh|kl)(\d+))?|(\d+))/g;

function resolveDeps(deps?: DiceDependencies): Required<DiceDependencies> {
  return {
    rng: deps?.rng ?? mathRandomSource,
    clock: deps?.clock ?? systemClock,
    idGenerator: deps?.idGenerator ?? defaultIdGenerator,
  };
}

/**
 * Parses multi-term dice expressions like:
 * - "2d6+3"
 * - "4d6kh3"
 * - "1d20+1d4-2"
 * - "8d6"
 * - "2d20kl1+5"
 */
export function parseDiceExpression(input: string): ParsedTerm[] | null {
  const cleaned = input.replace(/\s+/g, '').toLowerCase();
  if (!cleaned) return null;

  const normalized = cleaned.startsWith('+') || cleaned.startsWith('-') ? cleaned : `+${cleaned}`;
  const regex = new RegExp(TERM_REGEX.source, 'g');
  const terms: ParsedTerm[] = [];
  let consumed = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index !== consumed) return null;
    consumed = regex.lastIndex;

    const sign: 1 | -1 = match[1] === '-' ? -1 : 1;
    if (match[3] !== undefined) {
      const count = match[2] === '' ? 1 : parseInt(match[2], 10);
      const sides = parseInt(match[3], 10);
      if (count <= 0 || count > MAX_DICE_COUNT || sides < MIN_DIE_SIDES || sides > MAX_DIE_SIDES) {
        return null;
      }

      let keepType: 'kh' | 'kl' | undefined;
      let keepCount: number | undefined;
      if (match[4] && match[5]) {
        keepType = match[4] as 'kh' | 'kl';
        const parsedKeep = parseInt(match[5], 10);
        keepCount = parsedKeep <= 0 || parsedKeep > count ? count : parsedKeep;
      }

      terms.push({
        sign,
        kind: 'dice',
        count,
        sides,
        keepType,
        keepCount,
        raw: match[0].slice(1),
      });
    } else if (match[6] !== undefined) {
      terms.push({
        sign,
        kind: 'flat',
        value: parseInt(match[6], 10),
        raw: match[6],
      });
    }
  }

  return consumed === normalized.length && terms.length > 0 ? terms : null;
}

export function isValidDiceExpression(input: string): boolean {
  return parseDiceExpression(input) !== null;
}

function pickKeptIndices(rolls: number[], keepType: 'kh' | 'kl', keepCount: number): number[] {
  return rolls
    .map((val, idx) => ({ val, idx }))
    .sort((a, b) => (keepType === 'kh' ? b.val - a.val : a.val - b.val))
    .slice(0, keepCount)
    .map((item) => item.idx)
    .sort((a, b) => a - b);
}

function resolveAdvantageD20(
  mode: 'advantage' | 'disadvantage',
  rng: RandomSource
): { term: DiceTermResult; keptValue: number; pair: [number, number] } {
  const r1 = rng.nextInt(1, 20);
  const r2 = rng.nextInt(1, 20);
  const keepIdx = mode === 'advantage' ? (r1 >= r2 ? 0 : 1) : r1 <= r2 ? 0 : 1;
  const keptValue = keepIdx === 0 ? r1 : r2;

  return {
    term: {
      expression: mode === 'advantage' ? '2d20kh1' : '2d20kl1',
      sign: 1,
      rolls: [r1, r2],
      keptIndices: [keepIdx],
      sides: 20,
      subtotal: keptValue,
    },
    keptValue,
    pair: [r1, r2],
  };
}

function resolveStandardDice(term: ParsedTerm, rng: RandomSource): DiceTermResult {
  const count = term.count!;
  const sides = term.sides!;
  const rolls = Array.from({ length: count }, () => rng.nextInt(1, sides));
  const keptIndices =
    term.keepType && term.keepCount !== undefined
      ? pickKeptIndices(rolls, term.keepType, term.keepCount)
      : rolls.map((_, idx) => idx);
  const keptSum = keptIndices.reduce((sum, idx) => sum + rolls[idx], 0);

  return {
    expression: term.raw,
    sign: term.sign,
    rolls,
    keptIndices,
    sides,
    subtotal: term.sign * keptSum,
  };
}

function formatBreakdown(
  terms: DiceTermResult[],
  flatBonus: number,
  exhaustionPenalty: number
): string {
  const parts: string[] = [];
  for (const t of terms) {
    const rollText = t.rolls
      .map((r, i) => (t.keptIndices.includes(i) ? String(r) : `~${r}~`))
      .join(', ');
    const prefix = parts.length === 0 ? (t.sign === -1 ? '-' : '') : t.sign === -1 ? ' - ' : ' + ';
    parts.push(`${prefix}[${rollText}]`);
  }
  if (flatBonus !== 0) {
    parts.push(
      parts.length === 0
        ? String(flatBonus)
        : ` ${flatBonus > 0 ? '+' : '-'} ${Math.abs(flatBonus)}`
    );
  }
  if (exhaustionPenalty !== 0) {
    parts.push(` ${exhaustionPenalty > 0 ? '+' : '-'} ${Math.abs(exhaustionPenalty)} (exh)`);
  }
  return parts.join('');
}

function buildDisplayFormula(formula: string, exhaustionPenalty: number): string {
  return `${formula.replace(/\s+/g, '')}${
    exhaustionPenalty !== 0 ? formatMod(exhaustionPenalty) : ''
  }`;
}

export function rollExpression(formula: string, options?: RollOptions): DiceRollResult | null {
  const parsed = parseDiceExpression(formula);
  if (!parsed) return null;

  const { rng, clock, idGenerator } = resolveDeps(options?.deps);
  const mode: RollMode = options?.mode ?? 'normal';
  const exhaustionPenalty = options?.exhaustionPenalty ?? 0;

  const canApplyAdvDis =
    mode !== 'normal' &&
    parsed.some((t) => t.kind === 'dice' && t.count === 1 && t.sides === 20 && !t.keepType);

  const terms: DiceTermResult[] = [];
  let flatBonus = 0;
  let naturalD20: number | undefined;
  let d20Pair: [number, number] | undefined;
  let advApplied = false;

  for (const term of parsed) {
    if (term.kind === 'flat') {
      flatBonus += term.sign * (term.value ?? 0);
      continue;
    }

    if (
      canApplyAdvDis &&
      !advApplied &&
      term.count === 1 &&
      term.sides === 20 &&
      !term.keepType &&
      term.sign === 1
    ) {
      advApplied = true;
      const resolved = resolveAdvantageD20(mode as 'advantage' | 'disadvantage', rng);
      naturalD20 = resolved.keptValue;
      d20Pair = resolved.pair;
      terms.push(resolved.term);
      continue;
    }

    const diceTerm = resolveStandardDice(term, rng);
    if (term.sides === 20 && term.sign === 1 && naturalD20 === undefined) {
      if (term.count === 1) {
        naturalD20 = diceTerm.rolls[0];
      } else if (diceTerm.keptIndices.length === 1) {
        naturalD20 = diceTerm.rolls[diceTerm.keptIndices[0]];
        if (term.count === 2) {
          d20Pair = [diceTerm.rolls[0], diceTerm.rolls[1]];
        }
      }
    }
    terms.push(diceTerm);
  }

  const diceSum = terms.reduce((sum, t) => sum + t.subtotal, 0);
  const total = diceSum + flatBonus + exhaustionPenalty;
  const isD20Check = options?.isD20Test ?? naturalD20 !== undefined;

  return {
    id: idGenerator.next('roll'),
    timestamp: clock.timeLabel(),
    label: options?.label ?? 'Custom Roll',
    formula: buildDisplayFormula(formula, exhaustionPenalty),
    mode: advApplied ? mode : 'normal',
    total,
    terms,
    flatBonus,
    exhaustionPenalty,
    naturalD20,
    d20Pair,
    isCrit: isD20Check && naturalD20 === 20,
    isFumble: isD20Check && naturalD20 === 1,
    breakdown: formatBreakdown(terms, flatBonus, exhaustionPenalty),
  };
}

export function rollD20Check(
  label: string,
  modifier: number,
  options?: {
    mode?: RollMode;
    exhaustion?: number;
    deps?: DiceDependencies;
  }
): DiceRollResult {
  const exhaustionPenalty = options?.exhaustion
    ? getExhaustionD20Penalty(options.exhaustion)
    : 0;
  const formula = modifier === 0 ? '1d20' : `1d20${modifier > 0 ? '+' : ''}${modifier}`;
  return rollExpression(formula, {
    label,
    mode: options?.mode ?? 'normal',
    exhaustionPenalty,
    isD20Test: true,
    deps: options?.deps,
  })!;
}

export function rollHitDiceRecovery(
  dieSides: number,
  count: number,
  conMod: number,
  deps?: Pick<DiceDependencies, 'rng'>
): {
  rolls: number[];
  perDieTotals: number[];
  total: number;
} {
  const rng = deps?.rng ?? mathRandomSource;
  const rolls: number[] = [];
  const perDieTotals: number[] = [];
  let total = 0;

  for (let i = 0; i < count; i++) {
    const roll = rng.nextInt(1, dieSides);
    const healed = Math.max(1, roll + conMod);
    rolls.push(roll);
    perDieTotals.push(healed);
    total += healed;
  }

  return { rolls, perDieTotals, total };
}
