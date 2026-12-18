import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import {
  formatInitialHint,
  formatPokedexNumber,
} from '../game/pokemon-logic';
import {
  PokemonEntry,
  PokemonTypeInfo,
  TileState,
  getTypeInfo,
} from '../game/pokemon-types';

@Component({
  selector: 'app-pokemon-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tile-perspective h-full">
      <button
        type="button"
        (click)="tileClicked.emit(entry().id)"
        [disabled]="isRevealed()"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-pressed]="isFocused()"
        [attr.data-pokemon-id]="entry().id"
        [attr.data-solved]="tile().solved"
        class="group relative block w-full aspect-[4/5] sm:aspect-[5/6] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl disabled:cursor-default cursor-pointer"
      >
        <div
          class="tile-inner relative w-full h-full rounded-xl"
          [class.is-revealed]="isRevealed()"
          [class.just-solved]="isJustSolved()"
        >
          <!-- FRONT FACE (Unsolved) -->
          <div
            class="tile-face absolute inset-0 rounded-xl p-2 sm:p-2.5 flex flex-col justify-between overflow-hidden transition-colors duration-150 border"
            [class.bg-[#131A26]]="!isFocused()"
            [class.border-slate-800/90]="!isFocused()"
            [class.hover:bg-[#192334]]="!isFocused()"
            [class.hover:border-slate-600]="!isFocused()"
            [class.bg-[#1B2538]]="isFocused()"
            [class.border-amber-400]="isFocused()"
            [class.ring-2]="isFocused()"
            [class.ring-amber-400/35]="isFocused()"
          >
            <!-- Top Row: Pokédex Number + Hint Count Indicator -->
            <div class="flex items-center justify-between gap-1">
              <span
                class="font-mono tabular-nums text-[11px] sm:text-xs font-semibold tracking-tight"
                [class.text-amber-300]="isFocused()"
                [class.text-slate-400]="!isFocused()"
              >
                {{ formattedNumber() }}
              </span>
              @if (hasAnyHint()) {
                <span
                  class="font-mono tabular-nums text-[10px] font-medium text-amber-400/90"
                  title="Tipp aktiv"
                >
                  Tipp
                </span>
              }
            </div>

            <!-- Middle Area: Silhouette OR Subtle Pokéball Emblem -->
            <div class="relative flex-1 flex items-center justify-center my-1 min-h-0">
              @if (tile().hints.silhouette) {
                <!-- Luminous disc behind pitch-black brightness(0) silhouette for crisp dark-mode contrast -->
                <div
                  class="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-slate-200/85 flex items-center justify-center p-1.5 shadow-inner"
                >
                  @if (!imageFailed()) {
                    <img
                      [src]="entry().artworkUrl"
                      [alt]="'Silhouette von Pokémon ' + formattedNumber()"
                      loading="lazy"
                      referrerpolicy="no-referrer"
                      (error)="onImageError()"
                      class="w-full h-full object-contain select-none pointer-events-none brightness-0"
                    />
                  } @else {
                    <svg viewBox="0 0 40 40" class="w-10 h-10 text-slate-900" aria-hidden="true">
                      <circle cx="20" cy="20" r="16" fill="currentColor" opacity="0.85" />
                    </svg>
                  }
                </div>
              } @else {
                <svg
                  viewBox="0 0 48 48"
                  class="w-9 h-9 sm:w-11 sm:h-11 transition-transform duration-150 group-hover:scale-105"
                  [class.text-amber-400/35]="isFocused()"
                  [class.text-slate-700/60]="!isFocused()"
                  aria-hidden="true"
                >
                  <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="2" />
                  <line x1="5" y1="24" x2="43" y2="24" stroke="currentColor" stroke-width="2" />
                  <circle cx="24" cy="24" r="5" fill="#131A26" stroke="currentColor" stroke-width="2" />
                </svg>
              }
            </div>

            <!-- Bottom Hint Area: Type Badges & Initial Letter Mask -->
            <div class="flex flex-col items-center gap-1 min-h-[20px] justify-end">
              @if (tile().hints.type) {
                <div class="flex flex-wrap items-center justify-center gap-1">
                  @for (t of typeInfos(); track t.key) {
                    <span
                      class="px-1.5 py-0.5 rounded text-[10px] leading-none font-semibold border whitespace-nowrap"
                      [class]="t.bgClass + ' ' + t.textClass + ' ' + t.borderClass"
                    >
                      {{ t.labelDe }}
                    </span>
                  }
                </div>
              }

              @if (tile().hints.initial) {
                <div
                  class="w-full text-center font-mono text-[10px] sm:text-[11px] font-semibold text-amber-200 tracking-wider truncate"
                >
                  {{ initialMask() }}
                </div>
              }
            </div>
          </div>

          <!-- BACK FACE (Revealed: Solved or Given Up) -->
          <div
            class="tile-face tile-face-back absolute inset-0 rounded-xl p-2 sm:p-2.5 flex flex-col justify-between overflow-hidden border"
            [class.bg-[#152030]]="tile().solved"
            [class.border-emerald-500/45]="tile().solved"
            [class.bg-[#141821]]="tile().revealedByGiveUp"
            [class.border-rose-500/35]="tile().revealedByGiveUp"
          >
            <!-- Top Row: Pokédex Number + Points / Missed indicator -->
            <div class="flex items-center justify-between gap-1">
              <span class="font-mono tabular-nums text-[10px] sm:text-[11px] font-semibold text-slate-400">
                {{ formattedNumber() }}
              </span>
              @if (tile().solved) {
                <span class="font-mono tabular-nums text-[10px] font-bold text-emerald-400">
                  +{{ tile().pointsEarned }}
                </span>
              } @else if (tile().revealedByGiveUp) {
                <span class="text-[10px] font-medium text-rose-400/90">
                  Offen
                </span>
              }
            </div>

            <!-- Artwork -->
            <div class="relative flex-1 flex items-center justify-center my-0.5 min-h-0">
              @if (isRevealed() && !imageFailed()) {
                <img
                  [src]="entry().artworkUrl"
                  [alt]="entry().nameDe"
                  loading="lazy"
                  referrerpolicy="no-referrer"
                  (error)="onImageError()"
                  [class.opacity-65]="tile().revealedByGiveUp"
                  [class.saturate-50]="tile().revealedByGiveUp"
                  class="w-full h-full max-h-[84px] sm:max-h-[96px] object-contain select-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
                />
              } @else if (isRevealed()) {
                <div
                  class="w-14 h-14 rounded-full bg-slate-800/80 border border-slate-700 flex items-center justify-center font-display font-bold text-lg text-slate-300"
                >
                  {{ entry().nameDe.slice(0, 2) }}
                </div>
              }
            </div>

            <!-- German Name -->
            <div class="text-center pt-0.5">
              <div
                class="font-display text-xs sm:text-[13px] font-bold leading-tight truncate"
                [class.text-slate-50]="tile().solved"
                [class.text-slate-300]="tile().revealedByGiveUp"
                [title]="entry().nameDe"
              >
                {{ entry().nameDe }}
              </div>
            </div>
          </div>
        </div>
      </button>
    </div>
  `,
})
export class PokemonTile {
  readonly entry = input.required<PokemonEntry>();
  readonly tile = input.required<TileState>();
  readonly isFocused = input(false);
  readonly isJustSolved = input(false);

  readonly tileClicked = output<number>();

  readonly imageFailed = signal(false);

  readonly formattedNumber = computed(() => formatPokedexNumber(this.entry().id));

  readonly isRevealed = computed(
    () => this.tile().solved || this.tile().revealedByGiveUp,
  );

  readonly hasAnyHint = computed(() => {
    const h = this.tile().hints;
    return h.type || h.silhouette || h.initial;
  });

  readonly typeInfos = computed<readonly PokemonTypeInfo[]>(() =>
    this.entry().types.map((t) => getTypeInfo(t)),
  );

  readonly initialMask = computed(() => formatInitialHint(this.entry().nameDe));

  readonly ariaLabel = computed(() => {
    const num = this.formattedNumber();
    const t = this.tile();
    if (t.solved) {
      return `${num} ${this.entry().nameDe}, gelöst mit ${t.pointsEarned} Punkten`;
    }
    if (t.revealedByGiveUp) {
      return `${num} ${this.entry().nameDe}, aufgedeckt`;
    }
    return `Pokémon ${num} auswählen für Tipps`;
  });

  onImageError(): void {
    this.imageFailed.set(true);
  }
}
