import {
  BASE_POKEMON_POINTS,
  HINT_COSTS,
  HighscoreData,
  HintType,
  MAX_TIME_BONUS,
  MIN_POKEMON_POINTS,
  PokemonEntry,
  RunSummary,
  TIME_BONUS_DECAY_WINDOW_SEC,
  TIME_BONUS_FULL_WINDOW_SEC,
  TileHints,
  TileState,
} from './pokemon-types';

export function formatPokedexNumber(id: number): string {
  return `#${String(id).padStart(3, '0')}`;
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Normalizes a German Pokémon name or player input so casing, umlauts, ß,
 * accents, spaces, hyphens, and punctuation are matched tolerantly.
 */
export function normalizePokemonInput(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return '';
  }
  const umlautNormalized = trimmed
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss');

  // Strip combining marks after NFD decomposition (e.g., é -> e)
  const strippedDiacritics = umlautNormalized
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Keep lowercase ascii letters, digits, and explicit gender symbols ♀/♂
  return strippedDiacritics.replace(/[^a-z0-9♀♂]/g, '');
}

/**
 * Secondary normalization that folds umlauts to single ASCII letters (ä->a, ö->o, ü->u)
 * so both "maennlich" and "mannlich" or accidental missing dots still match gracefully.
 */
export function normalizeAsciiFold(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9♀♂]/g, '');
}

export function getAcceptedNameVariants(entry: PokemonEntry): string[] {
  const variants = new Set<string>();
  const primary = normalizePokemonInput(entry.nameDe);
  const folded = normalizeAsciiFold(entry.nameDe);

  if (primary) variants.add(primary);
  if (folded) variants.add(folded);

  // Special tolerant matching for Nidoran♀ (#029) and Nidoran♂ (#032)
  if (entry.id === 29) {
    variants.add('nidoran');
    variants.add('nidoran♀');
    variants.add('nidoranw');
    variants.add('nidoranf');
    variants.add('nidoranweiblich');
    variants.add('nidoranfemale');
  } else if (entry.id === 32) {
    variants.add('nidoran');
    variants.add('nidoran♂');
    variants.add('nidoranm');
    variants.add('nidoranmaennlich');
    variants.add('nidoranmannlich');
    variants.add('nidoranmale');
  }

  return Array.from(variants);
}

export interface MatchResult {
  readonly entry: PokemonEntry;
  readonly hintNote?: string;
}

/**
 * Finds an unsolved Pokémon matching the current player input.
 * - If a tile is currently focused and its name is a longer extension of the
 *   typed input (e.g. focused on #150 Mewtu while player has typed "mew"),
 *   defers matching unless forceSubmit is true.
 * - For "nidoran", prioritizes the focused Nidoran if applicable, otherwise
 *   #029 first and #032 second, returning a helpful hint note when the sibling
 *   is still unsolved.
 */
export function findMatchingPokemon(
  rawInput: string,
  entries: readonly PokemonEntry[],
  tileMap: ReadonlyMap<number, TileState>,
  focusedId: number | null,
  forceSubmit = false,
): MatchResult | null {
  const normalized = normalizePokemonInput(rawInput);
  const folded = normalizeAsciiFold(rawInput);
  if (!normalized && !folded) {
    return null;
  }

  // If the user explicitly focused a tile whose name starts with the current
  // input (and is longer than it), let them finish typing unless they hit Enter.
  if (!forceSubmit && focusedId !== null) {
    const focusedTile = tileMap.get(focusedId);
    const focusedEntry = entries.find((e) => e.id === focusedId);
    if (focusedTile && !focusedTile.solved && focusedEntry) {
      const focusedVariants = getAcceptedNameVariants(focusedEntry);
      const exactFocused = focusedVariants.some(
        (v) => v === normalized || v === folded,
      );
      if (exactFocused) {
        return buildMatchResult(focusedEntry, normalized, tileMap);
      }
      const isPrefixOfFocused = focusedVariants.some(
        (v) =>
          (normalized.length > 0 && v.startsWith(normalized) && v.length > normalized.length) ||
          (folded.length > 0 && v.startsWith(folded) && v.length > folded.length),
      );
      if (isPrefixOfFocused) {
        return null;
      }
    }
  }

  // Search all unsolved entries
  const candidates: PokemonEntry[] = [];
  for (const entry of entries) {
    const tile = tileMap.get(entry.id);
    if (!tile || tile.solved) {
      continue;
    }
    const variants = getAcceptedNameVariants(entry);
    if (variants.includes(normalized) || variants.includes(folded)) {
      candidates.push(entry);
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  // Prefer focused tile if among multiple matches (e.g. "nidoran" when #032 is focused)
  if (focusedId !== null) {
    const focusedCandidate = candidates.find((c) => c.id === focusedId);
    if (focusedCandidate) {
      return buildMatchResult(focusedCandidate, normalized, tileMap);
    }
  }

  return buildMatchResult(candidates[0], normalized, tileMap);
}

function buildMatchResult(
  entry: PokemonEntry,
  normalizedInput: string,
  tileMap: ReadonlyMap<number, TileState>,
): MatchResult {
  if (normalizedInput === 'nidoran') {
    const siblingId = entry.id === 29 ? 32 : 29;
    const siblingTile = tileMap.get(siblingId);
    if (siblingTile && !siblingTile.solved) {
      const siblingLabel = siblingId === 32 ? 'Nidoran♂' : 'Nidoran♀';
      return {
        entry,
        hintNote: `Tippe erneut „Nidoran“ für ${siblingLabel}`,
      };
    }
  }
  return {entry};
}

/**
 * Formats the initial letter hint for a Pokémon name, e.g.:
 * "Bisasam" -> "B _ _ _ _ _ _"
 * "Nidoran♀" -> "N _ _ _ _ _ _ ♀"
 */
export function formatInitialHint(nameDe: string): string {
  const chars = Array.from(nameDe.trim());
  if (chars.length === 0) {
    return '';
  }

  return chars
    .map((ch, idx) => {
      if (idx === 0) {
        return ch.toUpperCase();
      }
      if (ch === '♀' || ch === '♂' || ch === '-' || ch === ' ') {
        return ch;
      }
      return '_';
    })
    .join(' ');
}

export function calculateHintPenalty(hints: TileHints): number {
  let penalty = 0;
  if (hints.type) penalty += HINT_COSTS.type;
  if (hints.silhouette) penalty += HINT_COSTS.silhouette;
  if (hints.initial) penalty += HINT_COSTS.initial;
  return penalty;
}

export function calculateBaseValueForTile(hints: TileHints): number {
  const penalty = calculateHintPenalty(hints);
  return Math.max(MIN_POKEMON_POINTS, BASE_POKEMON_POINTS - penalty);
}

export function calculateTimeBonus(secondsSinceLastHit: number): number {
  const clamped = Math.max(0, secondsSinceLastHit);
  if (clamped <= TIME_BONUS_FULL_WINDOW_SEC) {
    return MAX_TIME_BONUS;
  }
  const decayElapsed = clamped - TIME_BONUS_FULL_WINDOW_SEC;
  if (decayElapsed >= TIME_BONUS_DECAY_WINDOW_SEC) {
    return 0;
  }
  const ratio = 1 - decayElapsed / TIME_BONUS_DECAY_WINDOW_SEC;
  return Math.max(0, Math.round(MAX_TIME_BONUS * ratio));
}

export interface PointBreakdown {
  readonly basePoints: number;
  readonly timeBonus: number;
  readonly totalPoints: number;
}

export function calculatePokemonPoints(
  hints: TileHints,
  secondsSinceLastHit: number,
): PointBreakdown {
  const basePoints = calculateBaseValueForTile(hints);
  const timeBonus = calculateTimeBonus(secondsSinceLastHit);
  return {
    basePoints,
    timeBonus,
    totalPoints: Math.max(MIN_POKEMON_POINTS, basePoints + timeBonus),
  };
}

export function getUsedHintsCount(tileMap: ReadonlyMap<number, TileState>): number {
  let count = 0;
  for (const tile of tileMap.values()) {
    if (tile.hints.type) count++;
    if (tile.hints.silhouette) count++;
    if (tile.hints.initial) count++;
  }
  return count;
}

export function createInitialTileMap(entries: readonly PokemonEntry[]): Map<number, TileState> {
  const map = new Map<number, TileState>();
  for (const entry of entries) {
    map.set(entry.id, {
      id: entry.id,
      solved: false,
      revealedByGiveUp: false,
      hints: {type: false, silhouette: false, initial: false},
      pointsEarned: 0,
      solvedAtMs: null,
    });
  }
  return map;
}

export function applyHintToTile(tile: TileState, hint: HintType): TileState {
  if (tile.solved || tile.hints[hint]) {
    return tile;
  }
  return {
    ...tile,
    hints: {
      ...tile.hints,
      [hint]: true,
    },
  };
}

export const EMPTY_HIGHSCORE: HighscoreData = {
  bestScore: 0,
  bestSolvedCount: 0,
  bestTimeSeconds: null,
  bestFullClearTimeSeconds: null,
};

export interface HighscoreEvaluation {
  readonly next: HighscoreData;
  readonly isNewBestScore: boolean;
  readonly isNewBestTime: boolean;
}

export function evaluateHighscore(
  current: HighscoreData,
  score: number,
  solvedCount: number,
  totalCount: number,
  elapsedSeconds: number,
): HighscoreEvaluation {
  const completedAll = solvedCount >= totalCount && totalCount > 0;
  const isNewBestScore = score > 0 && score > current.bestScore;

  let isNewBestTime = false;
  let nextFullClearTime = current.bestFullClearTimeSeconds;
  let nextBestTime = current.bestTimeSeconds;

  if (completedAll) {
    if (
      current.bestFullClearTimeSeconds === null ||
      elapsedSeconds < current.bestFullClearTimeSeconds
    ) {
      nextFullClearTime = elapsedSeconds;
      nextBestTime = elapsedSeconds;
      isNewBestTime = true;
    }
  } else if (
    solvedCount > 0 &&
    current.bestFullClearTimeSeconds === null &&
    (solvedCount > current.bestSolvedCount ||
      (solvedCount === current.bestSolvedCount &&
        (current.bestTimeSeconds === null || elapsedSeconds < current.bestTimeSeconds)))
  ) {
    nextBestTime = elapsedSeconds;
  }

  return {
    next: {
      bestScore: Math.max(current.bestScore, score),
      bestSolvedCount: Math.max(current.bestSolvedCount, solvedCount),
      bestTimeSeconds: nextBestTime,
      bestFullClearTimeSeconds: nextFullClearTime,
    },
    isNewBestScore,
    isNewBestTime,
  };
}

export function buildRunSummary(
  score: number,
  elapsedSeconds: number,
  solvedCount: number,
  totalCount: number,
  hintsUsed: number,
  evaluation: HighscoreEvaluation,
): RunSummary {
  return {
    score,
    elapsedSeconds,
    solvedCount,
    totalCount,
    hintsUsed,
    completedAll: solvedCount >= totalCount && totalCount > 0,
    isNewBestScore: evaluation.isNewBestScore,
    isNewBestTime: evaluation.isNewBestTime,
  };
}
