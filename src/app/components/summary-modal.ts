import {ChangeDetectionStrategy, Component, computed, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {formatTimer} from '../game/pokemon-logic';
import {HighscoreData, RunSummary} from '../game/pokemon-types';

@Component({
  selector: 'app-summary-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-modal-title"
    >
      <div
        class="w-full max-w-md rounded-2xl bg-[#131A26] border border-slate-700/90 shadow-2xl p-6 sm:p-7"
      >
        <!-- Header -->
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2
              id="summary-modal-title"
              class="font-display text-2xl sm:text-3xl font-extrabold text-slate-50 tracking-tight"
            >
              {{ summary().completedAll ? 'Alle 151 gefunden!' : 'Runde beendet' }}
            </h2>
            <p class="mt-1 text-sm text-slate-400">
              @if (summary().completedAll) {
                Meisterhafte Leistung — der Kanto-Pokédex ist vollständig.
              } @else {
                Alle übrigen Pokémon wurden auf dem Board aufgedeckt.
              }
            </p>
          </div>

          <button
            type="button"
            (click)="viewBoardClicked.emit()"
            aria-label="Auswertung schließen"
            class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <mat-icon class="!text-[20px] !w-[20px] !h-[20px]">close</mat-icon>
          </button>
        </div>

        <!-- Highscore Callout -->
        @if (summary().isNewBestScore || summary().isNewBestTime) {
          <div
            class="mt-4 flex items-center gap-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 px-3.5 py-2.5 text-sm font-semibold text-amber-200"
          >
            <mat-icon class="!text-[19px] !w-[19px] !h-[19px] text-amber-400">
              emoji_events
            </mat-icon>
            <span>
              @if (summary().isNewBestScore && summary().isNewBestTime) {
                Neuer Highscore & neue Bestzeit gespeichert!
              } @else if (summary().isNewBestScore) {
                Neuer Highscore im Browser gespeichert!
              } @else {
                Neue Bestzeit für alle 151 Pokémon!
              }
            </span>
          </div>
        }

        <!-- 4 Core Stat Tiles (tabular-nums) -->
        <div class="mt-5 grid grid-cols-2 gap-3">
          <div class="rounded-xl bg-[#0B0F17] border border-slate-800 p-3.5">
            <div class="text-xs text-slate-400">Endpunktzahl</div>
            <div
              class="mt-1 font-mono tabular-nums text-2xl font-bold text-amber-400"
              data-testid="summary-score"
            >
              {{ summary().score }}
            </div>
            <div class="mt-1 text-[11px] font-mono tabular-nums text-slate-500">
              Rekord: {{ highscore().bestScore }}
            </div>
          </div>

          <div class="rounded-xl bg-[#0B0F17] border border-slate-800 p-3.5">
            <div class="text-xs text-slate-400">Benötigte Zeit</div>
            <div
              class="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-100"
              data-testid="summary-time"
            >
              {{ formattedTime() }}
            </div>
            <div class="mt-1 text-[11px] font-mono tabular-nums text-slate-500">
              @if (formattedBestTime()) {
                Bestzeit: {{ formattedBestTime() }}
              } @else {
                Kanto-Laufzeit
              }
            </div>
          </div>

          <div class="rounded-xl bg-[#0B0F17] border border-slate-800 p-3.5">
            <div class="text-xs text-slate-400">Gefunden</div>
            <div
              class="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-400"
              data-testid="summary-solved"
            >
              {{ summary().solvedCount }} / {{ summary().totalCount }}
            </div>
          </div>

          <div class="rounded-xl bg-[#0B0F17] border border-slate-800 p-3.5">
            <div class="text-xs text-slate-400">Genutzte Tipps</div>
            <div
              class="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-100"
              data-testid="summary-hints"
            >
              {{ summary().hintsUsed }}
            </div>
          </div>
        </div>

        <!-- Actions -->
        <div class="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            data-start="true"
            (click)="restartClicked.emit()"
            class="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-sm sm:text-base px-5 py-3 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">refresh</mat-icon>
            <span>Neues Spiel</span>
          </button>

          <button
            type="button"
            (click)="viewBoardClicked.emit()"
            class="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm sm:text-base px-5 py-3 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">grid_view</mat-icon>
            <span>Board ansehen</span>
          </button>
        </div>
      </div>
    </div>
  `,
})
export class SummaryModal {
  readonly summary = input.required<RunSummary>();
  readonly highscore = input.required<HighscoreData>();

  readonly restartClicked = output<void>();
  readonly viewBoardClicked = output<void>();

  readonly formattedTime = computed(() =>
    formatTimer(this.summary().elapsedSeconds),
  );

  readonly formattedBestTime = computed<string | null>(() => {
    const hs = this.highscore();
    const target = hs.bestFullClearTimeSeconds ?? hs.bestTimeSeconds;
    return target !== null ? formatTimer(target) : null;
  });
}
