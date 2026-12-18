export type HintType = 'type' | 'silhouette' | 'initial';

export type GamePhase = 'loading' | 'title' | 'playing' | 'gameover';

export type TileFilter = 'all' | 'unsolved' | 'solved';

export interface PokemonTypeInfo {
  readonly key: string;
  readonly labelDe: string;
  readonly bgClass: string;
  readonly textClass: string;
  readonly borderClass: string;
}

export interface PokemonEntry {
  readonly id: number;
  readonly nameDe: string;
  readonly types: readonly string[];
  readonly artworkUrl: string;
}

export interface TileHints {
  readonly type: boolean;
  readonly silhouette: boolean;
  readonly initial: boolean;
}

export interface TileState {
  readonly id: number;
  readonly solved: boolean;
  readonly revealedByGiveUp: boolean;
  readonly hints: TileHints;
  readonly pointsEarned: number;
  readonly solvedAtMs: number | null;
}

export interface MatchFeedback {
  readonly id: number;
  readonly nameDe: string;
  readonly basePoints: number;
  readonly timeBonus: number;
  readonly totalPoints: number;
  readonly hintNote?: string;
  readonly timestamp: number;
}

export interface HighscoreData {
  readonly bestScore: number;
  readonly bestSolvedCount: number;
  readonly bestTimeSeconds: number | null;
  readonly bestFullClearTimeSeconds: number | null;
}

export interface RunSummary {
  readonly score: number;
  readonly elapsedSeconds: number;
  readonly solvedCount: number;
  readonly totalCount: number;
  readonly hintsUsed: number;
  readonly completedAll: boolean;
  readonly isNewBestScore: boolean;
  readonly isNewBestTime: boolean;
}

export const HINT_COSTS: Readonly<Record<HintType, number>> = {
  type: 20,
  silhouette: 30,
  initial: 15,
};

export const BASE_POKEMON_POINTS = 100;
export const MIN_POKEMON_POINTS = 10;
export const MAX_TIME_BONUS = 50;
export const TIME_BONUS_FULL_WINDOW_SEC = 3;
export const TIME_BONUS_DECAY_WINDOW_SEC = 27;

export const POKEMON_TYPE_MAP: Readonly<Record<string, PokemonTypeInfo>> = {
  normal: {
    key: 'normal',
    labelDe: 'Normal',
    bgClass: 'bg-stone-600/90',
    textClass: 'text-stone-50',
    borderClass: 'border-stone-400/40',
  },
  fire: {
    key: 'fire',
    labelDe: 'Feuer',
    bgClass: 'bg-orange-600/90',
    textClass: 'text-orange-50',
    borderClass: 'border-orange-400/40',
  },
  water: {
    key: 'water',
    labelDe: 'Wasser',
    bgClass: 'bg-sky-600/90',
    textClass: 'text-sky-50',
    borderClass: 'border-sky-400/40',
  },
  electric: {
    key: 'electric',
    labelDe: 'Elektro',
    bgClass: 'bg-amber-400/95',
    textClass: 'text-slate-950',
    borderClass: 'border-amber-200/60',
  },
  grass: {
    key: 'grass',
    labelDe: 'Pflanze',
    bgClass: 'bg-emerald-600/90',
    textClass: 'text-emerald-50',
    borderClass: 'border-emerald-400/40',
  },
  ice: {
    key: 'ice',
    labelDe: 'Eis',
    bgClass: 'bg-cyan-400/90',
    textClass: 'text-slate-950',
    borderClass: 'border-cyan-200/50',
  },
  fighting: {
    key: 'fighting',
    labelDe: 'Kampf',
    bgClass: 'bg-red-700/90',
    textClass: 'text-red-50',
    borderClass: 'border-red-400/40',
  },
  poison: {
    key: 'poison',
    labelDe: 'Gift',
    bgClass: 'bg-fuchsia-700/90',
    textClass: 'text-fuchsia-50',
    borderClass: 'border-fuchsia-400/40',
  },
  ground: {
    key: 'ground',
    labelDe: 'Boden',
    bgClass: 'bg-amber-700/90',
    textClass: 'text-amber-50',
    borderClass: 'border-amber-500/40',
  },
  flying: {
    key: 'flying',
    labelDe: 'Flug',
    bgClass: 'bg-indigo-500/90',
    textClass: 'text-indigo-50',
    borderClass: 'border-indigo-300/40',
  },
  psychic: {
    key: 'psychic',
    labelDe: 'Psycho',
    bgClass: 'bg-pink-600/90',
    textClass: 'text-pink-50',
    borderClass: 'border-pink-400/40',
  },
  bug: {
    key: 'bug',
    labelDe: 'Käfer',
    bgClass: 'bg-lime-600/90',
    textClass: 'text-slate-950',
    borderClass: 'border-lime-300/50',
  },
  rock: {
    key: 'rock',
    labelDe: 'Gestein',
    bgClass: 'bg-yellow-700/90',
    textClass: 'text-yellow-50',
    borderClass: 'border-yellow-500/40',
  },
  ghost: {
    key: 'ghost',
    labelDe: 'Geist',
    bgClass: 'bg-violet-700/90',
    textClass: 'text-violet-50',
    borderClass: 'border-violet-400/40',
  },
  dragon: {
    key: 'dragon',
    labelDe: 'Drache',
    bgClass: 'bg-indigo-700/95',
    textClass: 'text-indigo-50',
    borderClass: 'border-indigo-400/50',
  },
  dark: {
    key: 'dark',
    labelDe: 'Unlicht',
    bgClass: 'bg-neutral-700/95',
    textClass: 'text-neutral-100',
    borderClass: 'border-neutral-500/40',
  },
  steel: {
    key: 'steel',
    labelDe: 'Stahl',
    bgClass: 'bg-slate-500/90',
    textClass: 'text-slate-50',
    borderClass: 'border-slate-300/40',
  },
  fairy: {
    key: 'fairy',
    labelDe: 'Fee',
    bgClass: 'bg-rose-400/90',
    textClass: 'text-slate-950',
    borderClass: 'border-rose-200/60',
  },
};

export function getTypeInfo(typeKey: string): PokemonTypeInfo {
  const normalized = typeKey.toLowerCase();
  return (
    POKEMON_TYPE_MAP[normalized] ?? {
      key: normalized,
      labelDe: typeKey,
      bgClass: 'bg-slate-600/90',
      textClass: 'text-slate-50',
      borderClass: 'border-slate-400/40',
    }
  );
}
