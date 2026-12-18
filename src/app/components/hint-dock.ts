import {ChangeDetectionStrategy, Component, computed, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {
  calculateBaseValueForTile,
  formatInitialHint,
  formatPokedexNumber,
} from '../game/pokemon-logic';
import {
  HINT_COSTS,
  HintType,
  PokemonEntry,
  PokemonTypeInfo,
  TileState,
  getTypeInfo,
} from '../game/pokemon-types';

@Component({
  selector: 'app-hint-dock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <aside
      aria-label="Tipps für ausgewähltes Pokémon"
      class="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-2xl z-40 rounded-2xl bg-[#131A26]/98 border border-amber-400/50 shadow-2xl shadow-black/70 px-4 py-3.5 sm:px-5 sm:py-4 backdrop-blur-md"
    >
      <div class="flex flex-col gap-3">
        <!-- Header Row -->
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center flex-wrap gap-x-2.5 gap-y-1 min-w-0">
            <span class="font-mono tabular-nums text-sm sm:text-base font-bold text-amber-400">
              {{ formattedNumber() }}
            </span>
            <span class="text-sm font-semibold text-slate-100">
              Tipp anfordern
            </span>
            <span aria-hidden="true" class="text-slate-600">·</span>
            <span
              class="font-mono tabular-nums text-xs sm:text-sm text-slate-300"
              data-testid="hint-base-value"
            >
              Basiswert: <strong class="text-slate-100">{{ currentBasePoints() }} Pkt.</strong>
            </span>
          </div>

          <button
            type="button"
            (click)="closed.emit()"
            aria-label="Fokus schließen"
            class="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
          </button>
        </div>

        <!-- Active Hint Preview (if any hint unlocked for this tile) -->
        @if (hasAnyHint()) {
          <div
            class="flex flex-wrap items-center gap-3 text-xs text-slate-300 bg-[#0B0F17]/75 border border-slate-800 rounded-xl px-3 py-2"
          >
            @if (tile().hints.type) {
              <div class="flex items-center gap-1.5">
                <span class="text-slate-400">Typ:</span>
                @for (t of typeInfos(); track t.key) {
                  <span
                    class="px-1.5 py-0.5 rounded text-[11px] leading-none font-semibold border"
                    [class]="t.bgClass + ' ' + t.textClass + ' ' + t.borderClass"
                  >
                    {{ t.labelDe }}
                  </span>
                }
              </div>
            }
            @if (tile().hints.initial) {
              <div class="flex items-center gap-1.5">
                <span class="text-slate-400">Muster:</span>
                <span class="font-mono font-bold text-amber-200 tracking-wider">
                  {{ initialMask() }}
                </span>
              </div>
            }
            @if (tile().hints.silhouette) {
              <span class="text-emerald-300">Silhouette auf Kachel sichtbar</span>
            }
          </div>
        }

        <!-- 3 Hint Action Buttons -->
        <div class="grid grid-cols-3 gap-2 sm:gap-2.5">
          <!-- Typ anzeigen (-20) -->
          <button
            type="button"
            (click)="hintRequested.emit('type')"
            [disabled]="tile().hints.type"
            class="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-all duration-150 cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            [class.bg-slate-800/50]="tile().hints.type"
            [class.border-slate-700/60]="tile().hints.type"
            [class.text-slate-400]="tile().hints.type"
            [class.bg-[#1B2538]]="!tile().hints.type"
            [class.border-slate-700]="!tile().hints.type"
            [class.text-slate-100]="!tile().hints.type"
            [class.hover:border-amber-400/70]="!tile().hints.type"
            [class.hover:bg-[#223048]]="!tile().hints.type"
          >
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-sky-400">
              {{ tile().hints.type ? 'check' : 'label' }}
            </mat-icon>
            <span class="whitespace-nowrap">Typ</span>
            <span class="font-mono tabular-nums text-[11px] text-rose-300">
              {{ tile().hints.type ? 'Aktiv' : '-' + hintCosts.type }}
            </span>
          </button>

          <!-- Silhouette anzeigen (-30) -->
          <button
            type="button"
            (click)="hintRequested.emit('silhouette')"
            [disabled]="tile().hints.silhouette"
            class="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-all duration-150 cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            [class.bg-slate-800/50]="tile().hints.silhouette"
            [class.border-slate-700/60]="tile().hints.silhouette"
            [class.text-slate-400]="tile().hints.silhouette"
            [class.bg-[#1B2538]]="!tile().hints.silhouette"
            [class.border-slate-700]="!tile().hints.silhouette"
            [class.text-slate-100]="!tile().hints.silhouette"
            [class.hover:border-amber-400/70]="!tile().hints.silhouette"
            [class.hover:bg-[#223048]]="!tile().hints.silhouette"
          >
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-amber-400">
              {{ tile().hints.silhouette ? 'check' : 'visibility' }}
            </mat-icon>
            <span class="whitespace-nowrap">Silhouette</span>
            <span class="font-mono tabular-nums text-[11px] text-rose-300">
              {{ tile().hints.silhouette ? 'Aktiv' : '-' + hintCosts.silhouette }}
            </span>
          </button>

          <!-- Anfangsbuchstabe (-15) -->
          <button
            type="button"
            (click)="hintRequested.emit('initial')"
            [disabled]="tile().hints.initial"
            class="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-all duration-150 cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            [class.bg-slate-800/50]="tile().hints.initial"
            [class.border-slate-700/60]="tile().hints.initial"
            [class.text-slate-400]="tile().hints.initial"
            [class.bg-[#1B2538]]="!tile().hints.initial"
            [class.border-slate-700]="!tile().hints.initial"
            [class.text-slate-100]="!tile().hints.initial"
            [class.hover:border-amber-400/70]="!tile().hints.initial"
            [class.hover:bg-[#223048]]="!tile().hints.initial"
          >
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-emerald-400">
              {{ tile().hints.initial ? 'check' : 'spellcheck' }}
            </mat-icon>
            <span class="whitespace-nowrap">Buchstabe</span>
            <span class="font-mono tabular-nums text-[11px] text-rose-300">
              {{ tile().hints.initial ? 'Aktiv' : '-' + hintCosts.initial }}
            </span>
          </button>
        </div>
      </div>
    </aside>
  `,
})
export class HintDock {
  readonly entry = input.required<PokemonEntry>();
  readonly tile = input.required<TileState>();

  readonly hintRequested = output<HintType>();
  readonly closed = output<void>();

  readonly hintCosts = HINT_COSTS;

  readonly formattedNumber = computed(() => formatPokedexNumber(this.entry().id));

  readonly currentBasePoints = computed(() =>
    calculateBaseValueForTile(this.tile().hints),
  );

  readonly hasAnyHint = computed(() => {
    const h = this.tile().hints;
    return h.type || h.silhouette || h.initial;
  });

  readonly typeInfos = computed<readonly PokemonTypeInfo[]>(() =>
    this.entry().types.map((t) => getTypeInfo(t)),
  );

  readonly initialMask = computed(() => formatInitialHint(this.entry().nameDe));
}
