import {
  Injectable,
  OnDestroy,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {
  EMPTY_HIGHSCORE,
  applyHintToTile,
  buildRunSummary,
  calculatePokemonPoints,
  createInitialTileMap,
  evaluateHighscore,
  findMatchingPokemon,
  getUsedHintsCount,
} from './pokemon-logic';
import {
  GamePhase,
  HighscoreData,
  HintType,
  MatchFeedback,
  PokemonEntry,
  RunSummary,
  TileFilter,
  TileState,
} from './pokemon-types';
import {PokedexLoader} from './pokedex-loader';
import {SoundFx} from './sound-fx';

const HIGHSCORE_STORAGE_KEY = 'pokedex151_highscore_v1';

@Injectable({providedIn: 'root'})
export class GameStore implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly loader = inject(PokedexLoader);
  private readonly soundFx = inject(SoundFx);

  readonly phase = signal<GamePhase>('loading');
  readonly entries = signal<readonly PokemonEntry[]>([]);
  readonly tiles = signal<ReadonlyMap<number, TileState>>(new Map());
  readonly score = signal(0);
  readonly elapsedSeconds = signal(0);
  readonly focusedTileId = signal<number | null>(null);
  readonly activeFilter = signal<TileFilter>('all');
  readonly lastFeedback = signal<MatchFeedback | null>(null);
  readonly lastSolvedTileId = signal<number | null>(null);
  readonly highscore = signal<HighscoreData>(EMPTY_HIGHSCORE);
  readonly runSummary = signal<RunSummary | null>(null);
  readonly showSummaryModal = signal(false);
  readonly showGiveUpConfirm = signal(false);

  readonly loadedCount = this.loader.loadedCount;
  readonly totalCount = this.loader.totalCount;
  readonly usedOfflineFallback = this.loader.usedOfflineFallback;

  readonly solvedCount = computed(() => {
    let count = 0;
    for (const tile of this.tiles().values()) {
      if (tile.solved) count++;
    }
    return count;
  });

  readonly unsolvedCount = computed(
    () => this.entries().length - this.solvedCount(),
  );

  readonly hintsUsedCount = computed(() => getUsedHintsCount(this.tiles()));

  readonly progressPercent = computed(() => {
    const total = this.entries().length;
    if (total === 0) return 0;
    return Math.round((this.solvedCount() / total) * 100);
  });

  readonly focusedEntry = computed<PokemonEntry | null>(() => {
    const id = this.focusedTileId();
    if (id === null) return null;
    return this.entries().find((e) => e.id === id) ?? null;
  });

  readonly focusedTile = computed<TileState | null>(() => {
    const id = this.focusedTileId();
    if (id === null) return null;
    return this.tiles().get(id) ?? null;
  });

  readonly filteredEntries = computed<readonly PokemonEntry[]>(() => {
    const filter = this.activeFilter();
    const list = this.entries();
    const map = this.tiles();
    if (filter === 'all') return list;
    return list.filter((entry) => {
      const tile = map.get(entry.id);
      const isSolved = tile?.solved ?? false;
      return filter === 'solved' ? isSolved : !isSolved;
    });
  });

  private timerHandle: ReturnType<typeof setInterval> | null = null;
  private startTimestampMs = 0;
  private lastHitTimestampMs = 0;
  private initialized = false;

  async initialize(autoStart = false): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    this.loadHighscoreFromStorage();
    this.phase.set('loading');
    this.syncBodyState('loading');

    const loadedEntries = await this.loader.loadAll();
    this.entries.set(loadedEntries);
    this.tiles.set(createInitialTileMap(loadedEntries));

    if (autoStart) {
      this.startGame();
    } else {
      this.phase.set('title');
      this.syncBodyState('title');
    }
  }

  startGame(): void {
    this.stopTimer();
    const currentEntries = this.entries();
    this.tiles.set(createInitialTileMap(currentEntries));
    this.score.set(0);
    this.elapsedSeconds.set(0);
    this.focusedTileId.set(null);
    this.activeFilter.set('all');
    this.lastFeedback.set(null);
    this.lastSolvedTileId.set(null);
    this.runSummary.set(null);
    this.showSummaryModal.set(false);
    this.showGiveUpConfirm.set(false);

    const now = Date.now();
    this.startTimestampMs = now;
    this.lastHitTimestampMs = now;

    this.phase.set('playing');
    this.syncBodyState('playing');
    this.startTimer();
  }

  tryMatchInput(rawInput: string, forceSubmit = false): boolean {
    if (this.phase() !== 'playing') {
      return false;
    }

    const match = findMatchingPokemon(
      rawInput,
      this.entries(),
      this.tiles(),
      this.focusedTileId(),
      forceSubmit,
    );

    if (!match) {
      return false;
    }

    const {entry, hintNote} = match;
    const currentMap = this.tiles();
    const existingTile = currentMap.get(entry.id);
    if (!existingTile || existingTile.solved) {
      return false;
    }

    const now = Date.now();
    const secondsSinceLastHit = Math.max(0, (now - this.lastHitTimestampMs) / 1000);
    const breakdown = calculatePokemonPoints(existingTile.hints, secondsSinceLastHit);
    this.lastHitTimestampMs = now;

    const updatedMap = new Map(currentMap);
    updatedMap.set(entry.id, {
      ...existingTile,
      solved: true,
      revealedByGiveUp: false,
      pointsEarned: breakdown.totalPoints,
      solvedAtMs: now,
    });
    this.tiles.set(updatedMap);

    const nextScore = this.score() + breakdown.totalPoints;
    this.score.set(nextScore);
    this.lastSolvedTileId.set(entry.id);
    this.lastFeedback.set({
      id: entry.id,
      nameDe: entry.nameDe,
      basePoints: breakdown.basePoints,
      timeBonus: breakdown.timeBonus,
      totalPoints: breakdown.totalPoints,
      hintNote,
      timestamp: now,
    });

    if (this.focusedTileId() === entry.id) {
      this.focusedTileId.set(null);
    }

    this.soundFx.playRevealChime(breakdown.timeBonus >= 35);

    // Check victory condition (all 151 solved)
    if (this.solvedCount() >= this.entries().length && this.entries().length > 0) {
      this.finishRound(true);
    }

    return true;
  }

  focusTile(id: number): void {
    if (this.phase() !== 'playing') {
      return;
    }
    const tile = this.tiles().get(id);
    if (!tile || tile.solved) {
      this.focusedTileId.set(null);
      return;
    }
    if (this.focusedTileId() === id) {
      this.focusedTileId.set(null);
    } else {
      this.focusedTileId.set(id);
    }
  }

  clearFocus(): void {
    this.focusedTileId.set(null);
  }

  requestHint(hint: HintType): void {
    if (this.phase() !== 'playing') return;
    const id = this.focusedTileId();
    if (id === null) return;

    const currentMap = this.tiles();
    const tile = currentMap.get(id);
    if (!tile || tile.solved || tile.hints[hint]) {
      return;
    }

    const updatedMap = new Map(currentMap);
    updatedMap.set(id, applyHintToTile(tile, hint));
    this.tiles.set(updatedMap);
    this.soundFx.playHintTone();
  }

  setFilter(filter: TileFilter): void {
    this.activeFilter.set(filter);
  }

  openGiveUpConfirm(): void {
    if (this.phase() !== 'playing') return;
    this.showGiveUpConfirm.set(true);
  }

  cancelGiveUp(): void {
    this.showGiveUpConfirm.set(false);
  }

  confirmGiveUp(): void {
    if (this.phase() !== 'playing') return;
    this.showGiveUpConfirm.set(false);
    this.focusedTileId.set(null);
    this.activeFilter.set('all');

    // Reveal all remaining unsolved tiles marked as revealedByGiveUp
    const updatedMap = new Map(this.tiles());
    for (const [id, tile] of updatedMap.entries()) {
      if (!tile.solved) {
        updatedMap.set(id, {
          ...tile,
          revealedByGiveUp: true,
        });
      }
    }
    this.tiles.set(updatedMap);
    this.finishRound(false);
  }

  openSummaryModal(): void {
    if (this.runSummary()) {
      this.showSummaryModal.set(true);
    }
  }

  closeSummaryModal(): void {
    this.showSummaryModal.set(false);
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private finishRound(completedAll: boolean): void {
    this.stopTimer();
    const finalElapsed =
      this.startTimestampMs > 0
        ? Math.max(this.elapsedSeconds(), Math.floor((Date.now() - this.startTimestampMs) / 1000))
        : this.elapsedSeconds();
    this.elapsedSeconds.set(finalElapsed);

    const solved = this.solvedCount();
    const total = this.entries().length;
    const hintsUsed = this.hintsUsedCount();
    const finalScore = this.score();

    const evaluation = evaluateHighscore(
      this.highscore(),
      finalScore,
      solved,
      total,
      finalElapsed,
    );
    this.highscore.set(evaluation.next);
    this.saveHighscoreToStorage(evaluation.next);

    const summary = buildRunSummary(
      finalScore,
      finalElapsed,
      solved,
      total,
      hintsUsed,
      evaluation,
    );
    this.runSummary.set(summary);
    this.phase.set('gameover');
    this.syncBodyState('gameover');
    this.showSummaryModal.set(true);

    if (completedAll) {
      this.soundFx.playVictoryFanfare();
    } else {
      this.soundFx.playGiveUpTone();
    }
  }

  private startTimer(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.stopTimer();
    this.timerHandle = setInterval(() => {
      if (this.phase() !== 'playing') {
        this.stopTimer();
        return;
      }
      const secs = Math.floor((Date.now() - this.startTimestampMs) / 1000);
      if (secs !== this.elapsedSeconds()) {
        this.elapsedSeconds.set(secs);
      }
    }, 250);
  }

  private stopTimer(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  private syncBodyState(state: GamePhase): void {
    if (isPlatformBrowser(this.platformId)) {
      document.body.dataset['state'] = state;
    }
  }

  private loadHighscoreFromStorage(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const raw = window.localStorage.getItem(HIGHSCORE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<HighscoreData>;
      this.highscore.set({
        bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
        bestSolvedCount:
          typeof parsed.bestSolvedCount === 'number' ? parsed.bestSolvedCount : 0,
        bestTimeSeconds:
          typeof parsed.bestTimeSeconds === 'number' ? parsed.bestTimeSeconds : null,
        bestFullClearTimeSeconds:
          typeof parsed.bestFullClearTimeSeconds === 'number'
            ? parsed.bestFullClearTimeSeconds
            : null,
      });
    } catch {
      // Ignore malformed storage
    }
  }

  private saveHighscoreToStorage(data: HighscoreData): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      window.localStorage.setItem(HIGHSCORE_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }
}
