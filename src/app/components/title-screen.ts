import {ChangeDetectionStrategy, Component, computed, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {formatTimer} from '../game/pokemon-logic';
import {GamePhase, HighscoreData} from '../game/pokemon-types';

@Component({
  selector: 'app-title-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <main
      class="relative min-h-dvh flex flex-col items-center justify-center px-5 py-12 overflow-hidden"
    >
      <!-- Subtle atmospheric radial field -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_22%,rgba(225,29,72,0.14),transparent_56%),radial-gradient(circle_at_80%_78%,rgba(245,158,11,0.08),transparent_48%)]"
      ></div>

      <!-- Subtle decorative Kanto grid backdrop -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 opacity-[0.045] [background-image:linear-gradient(to_right,#94a3b8_1px,transparent_1px),linear-gradient(to_bottom,#94a3b8_1px,transparent_1px)] [background-size:64px_64px]"
      ></div>

      <section
        class="relative z-10 w-full max-w-xl flex flex-col items-center text-center"
      >
        <!-- Custom Inline SVG PokéDex 151 Emblem -->
        <div class="mb-7 flex flex-col items-center">
          <svg
            viewBox="0 0 96 96"
            class="w-20 h-20 sm:w-24 sm:h-24 mb-5 drop-shadow-[0_12px_28px_rgba(225,29,72,0.28)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="dexUpper" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#f43f5e" />
                <stop offset="100%" stop-color="#be123c" />
              </linearGradient>
              <linearGradient id="dexLower" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#1e293b" />
                <stop offset="100%" stop-color="#0f172a" />
              </linearGradient>
            </defs>
            <!-- Outer ring -->
            <circle cx="48" cy="48" r="44" fill="#0b0f17" stroke="#334155" stroke-width="2.5" />
            <!-- Top crimson half -->
            <path d="M 8 48 A 40 40 0 0 1 88 48 Z" fill="url(#dexUpper)" />
            <!-- Bottom dark slate half -->
            <path d="M 8 48 A 40 40 0 0 0 88 48 Z" fill="url(#dexLower)" />
            <!-- Center divider band -->
            <rect x="6" y="44" width="84" height="8" fill="#0b0f17" />
            <!-- Center lens socket -->
            <circle cx="48" cy="48" r="15" fill="#0b0f17" stroke="#e2e8f0" stroke-width="2.5" />
            <circle cx="48" cy="48" r="8" fill="#f8fafc" />
            <circle cx="45" cy="45" r="2.5" fill="#cbd5e1" />
          </svg>

          <h1
            class="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-slate-50 [text-wrap:balance]"
          >
            PokéDex 151
          </h1>
          <p class="mt-3 text-base sm:text-lg text-slate-300 max-w-md leading-relaxed">
            Errate alle 151 Kanto-Pokémon der 1. Generation gegen die Zeit — mit
            offiziellen Artworks, gezielten Tipps und Zeitbonus.
          </p>
        </div>

        @if (phase() === 'loading') {
          <!-- Loading Progress Card -->
          <div
            class="w-full max-w-md rounded-2xl bg-[#131A26] border border-slate-800 p-6 sm:p-7 shadow-lg"
            role="status"
            aria-live="polite"
          >
            <div class="flex items-center justify-between text-sm mb-3">
              <span class="font-medium text-slate-200">Lade PokéAPI-Daten…</span>
              <span class="font-mono tabular-nums text-slate-300 font-semibold">
                {{ loadedCount() }} / {{ totalCount() }}
              </span>
            </div>

            <div
              class="h-2.5 w-full rounded-full bg-slate-800/90 overflow-hidden"
              role="progressbar"
              [attr.aria-valuenow]="loadingPercent()"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div
                class="h-full bg-rose-500 rounded-full transition-transform duration-200 ease-out origin-left"
                [style.transform]="'scaleX(' + loadingRatio() + ')'"
              ></div>
            </div>

            <p class="mt-3 text-xs text-slate-400">
              Deutsche Namen, Typen und offizielle Artworks werden vorbereitet.
            </p>
          </div>
        } @else {
          <!-- Highscore strip (only when a previous score exists) -->
          @if (highscore().bestScore > 0) {
            <div
              class="mb-7 w-full max-w-md rounded-2xl bg-[#131A26] border border-slate-800/90 px-5 py-4"
            >
              <div class="flex items-center justify-around gap-4 text-center">
                <div>
                  <div class="text-xs text-slate-400">Bestpunktzahl</div>
                  <div class="mt-0.5 font-mono tabular-nums text-xl font-bold text-amber-400">
                    {{ highscore().bestScore }}
                  </div>
                </div>
                <div aria-hidden="true" class="h-8 w-px bg-slate-800"></div>
                <div>
                  <div class="text-xs text-slate-400">Meiste Treffer</div>
                  <div class="mt-0.5 font-mono tabular-nums text-xl font-bold text-slate-100">
                    {{ highscore().bestSolvedCount }} / 151
                  </div>
                </div>
                @if (formattedBestTime()) {
                  <div aria-hidden="true" class="h-8 w-px bg-slate-800"></div>
                  <div>
                    <div class="text-xs text-slate-400">
                      {{ highscore().bestFullClearTimeSeconds !== null ? 'Bestzeit (151)' : 'Beste Zeit' }}
                    </div>
                    <div class="mt-0.5 font-mono tabular-nums text-xl font-bold text-emerald-400">
                      {{ formattedBestTime() }}
                    </div>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Primary Start CTA -->
          <button
            type="button"
            data-start="true"
            (click)="startClicked.emit()"
            class="group inline-flex items-center justify-center gap-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white font-display font-bold text-lg px-9 py-4 shadow-md shadow-rose-950/50 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F17] whitespace-nowrap"
          >
            <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">play_arrow</mat-icon>
            <span>Spiel starten</span>
          </button>

          <!-- Clean unboxed rules summary -->
          <div
            class="mt-8 flex flex-col sm:flex-row items-center justify-center gap-y-1.5 sm:gap-x-3 text-xs sm:text-sm text-slate-400"
          >
            <span class="whitespace-nowrap">100 Basispunkte + Zeitbonus</span>
            <span aria-hidden="true" class="hidden sm:inline">·</span>
            <span class="whitespace-nowrap">Kachel anklicken für Tipps</span>
            <span aria-hidden="true" class="hidden sm:inline">·</span>
            <span class="whitespace-nowrap">Enter oder Leertaste zum Starten</span>
          </div>
        }
      </section>
    </main>
  `,
})
export class TitleScreen {
  readonly phase = input.required<GamePhase>();
  readonly loadedCount = input.required<number>();
  readonly totalCount = input.required<number>();
  readonly highscore = input.required<HighscoreData>();

  readonly startClicked = output<void>();

  readonly loadingRatio = computed(() => {
    const total = this.totalCount();
    if (total <= 0) return 0;
    return Math.min(1, Math.max(0, this.loadedCount() / total));
  });

  readonly loadingPercent = computed(() => Math.round(this.loadingRatio() * 100));

  readonly formattedBestTime = computed<string | null>(() => {
    const hs = this.highscore();
    const target = hs.bestFullClearTimeSeconds ?? hs.bestTimeSeconds;
    return target !== null ? formatTimer(target) : null;
  });
}
