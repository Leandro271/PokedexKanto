import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {formatPokedexNumber, formatTimer} from '../game/pokemon-logic';
import {GamePhase, MatchFeedback} from '../game/pokemon-types';
import {SoundFx} from '../game/sound-fx';

@Component({
  selector: 'app-game-hud',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <header
      class="sticky top-0 z-30 bg-[#0B0F17]/95 border-b border-slate-800/90 backdrop-blur-md"
    >
      <div class="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3">
        <!-- Desktop single-row / Mobile compact 2-row layout -->
        <div
          class="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 md:gap-5"
        >
          <!-- Row 1 (Mobile): Stats + Utility Controls | Left Zone (Desktop): Brand + Stats -->
          <div class="flex items-center justify-between md:justify-start gap-2 sm:gap-5 min-w-0 shrink-0">
            <div class="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <!-- Compact Pokéball emblem -->
              <svg viewBox="0 0 32 32" class="hidden sm:block w-7 h-7 shrink-0" aria-hidden="true">
                <circle cx="16" cy="16" r="14.5" fill="#0b0f17" stroke="#334155" stroke-width="1.5" />
                <path d="M 3 16 A 13 13 0 0 1 29 16 Z" fill="#e11d48" />
                <path d="M 3 16 A 13 13 0 0 0 29 16 Z" fill="#1e293b" />
                <rect x="2" y="14.5" width="28" height="3" fill="#0b0f17" />
                <circle cx="16" cy="16" r="4.5" fill="#0b0f17" stroke="#f1f5f9" stroke-width="1.5" />
                <circle cx="16" cy="16" r="2" fill="#f8fafc" />
              </svg>

              <!-- Core Metrics (tabular numerals, strictly single-line) -->
              <div class="flex items-center gap-2.5 sm:gap-4">
                <div class="flex flex-col leading-none shrink-0">
                  <span class="text-[10px] text-slate-400">Fortschritt</span>
                  <span
                    class="mt-0.5 font-mono tabular-nums text-xs sm:text-base font-bold text-slate-100 whitespace-nowrap"
                    data-testid="hud-progress"
                  >
                    {{ solvedCount() }}<span class="text-slate-500 font-medium"> / {{ totalCount() }}</span>
                  </span>
                </div>

                <div aria-hidden="true" class="h-6 w-px bg-slate-800 shrink-0"></div>

                <div class="flex flex-col leading-none shrink-0">
                  <span class="text-[10px] text-slate-400">Zeit</span>
                  <span
                    class="mt-0.5 font-mono tabular-nums text-xs sm:text-base font-bold text-slate-100 whitespace-nowrap"
                    data-testid="hud-timer"
                  >
                    {{ formattedTime() }}
                  </span>
                </div>

                <div aria-hidden="true" class="h-6 w-px bg-slate-800 shrink-0"></div>

                <div class="relative flex flex-col leading-none shrink-0">
                  <span class="text-[10px] text-slate-400">Punkte</span>
                  <div class="mt-0.5 flex items-baseline gap-1">
                    <span
                      class="font-mono tabular-nums text-xs sm:text-base font-bold text-amber-400 whitespace-nowrap"
                      data-testid="hud-score"
                    >
                      {{ score() }}
                    </span>
                    @if (deltaToast(); as delta) {
                      <span
                        class="font-mono tabular-nums text-[11px] font-bold text-emerald-400 animate-score-delta whitespace-nowrap"
                      >
                        +{{ delta.totalPoints }}
                      </span>
                    }
                  </div>
                </div>
              </div>
            </div>

            <!-- Mobile-only compact action buttons (guaranteed zero overflow on 390px) -->
            <div class="flex md:hidden items-center gap-1.5 shrink-0">
              <button
                type="button"
                (click)="soundFx.toggleMute()"
                [attr.aria-label]="soundFx.muted() ? 'Ton einschalten' : 'Ton ausschalten'"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#131A26] border border-slate-800 text-slate-300 hover:text-slate-100 hover:border-slate-700 transition-colors cursor-pointer"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
                  {{ soundFx.muted() ? 'volume_off' : 'volume_up' }}
                </mat-icon>
              </button>

              @if (phase() === 'playing') {
                <button
                  type="button"
                  (click)="giveUpClicked.emit()"
                  aria-label="Aufgeben und alle aufdecken"
                  title="Aufgeben"
                  class="inline-flex items-center justify-center gap-1 h-9 px-2 sm:px-2.5 rounded-lg bg-[#131A26] border border-slate-800 text-rose-300 hover:bg-rose-950/40 hover:border-rose-500/40 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">flag</mat-icon>
                  <span class="hidden min-[420px]:inline">Aufgeben</span>
                </button>
              } @else {
                <button
                  type="button"
                  (click)="showSummaryClicked.emit()"
                  aria-label="Auswertung anzeigen"
                  title="Auswertung"
                  class="inline-flex items-center justify-center gap-1 h-9 px-2 sm:px-2.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">emoji_events</mat-icon>
                  <span class="hidden min-[420px]:inline">Bilanz</span>
                </button>
              }

              <button
                type="button"
                (click)="restartClicked.emit()"
                aria-label="Neues Spiel starten"
                title="Neues Spiel"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">refresh</mat-icon>
              </button>
            </div>
          </div>

          <!-- Center Zone: Sticky Pokémon Name Input -->
          <div class="relative flex-1 max-w-xl w-full min-w-0">
            <label for="pokemon-guess-input" class="sr-only">
              Pokémon-Name eingeben
            </label>

            @if (phase() === 'playing') {
              <form (submit)="onSubmit($event)" class="relative flex items-center">
                <mat-icon
                  aria-hidden="true"
                  class="pointer-events-none absolute left-3 text-slate-400 !text-[19px] !w-[19px] !h-[19px]"
                >
                  search
                </mat-icon>
                <input
                  #guessInput
                  id="pokemon-guess-input"
                  type="text"
                  [formControl]="guessControl"
                  autocomplete="off"
                  autocorrect="off"
                  autocapitalize="off"
                  spellcheck="false"
                  [placeholder]="inputPlaceholder()"
                  [class.animate-match-flash]="matchFlashActive()"
                  [class.border-emerald-500]="matchFlashActive()"
                  class="w-full h-10 sm:h-11 pl-9 pr-9 rounded-xl bg-[#131A26] border border-slate-700/90 text-sm sm:text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/25 transition-all duration-150"
                />
                @if (guessControl.value) {
                  <button
                    type="button"
                    (click)="clearInput()"
                    aria-label="Eingabe leeren"
                    class="absolute right-2 inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">close</mat-icon>
                  </button>
                }
              </form>
            } @else {
              <div
                class="h-10 sm:h-11 px-3.5 rounded-xl bg-[#131A26] border border-slate-800 flex items-center justify-between text-xs sm:text-sm text-slate-300"
              >
                <span class="truncate">
                  Runde beendet · {{ solvedCount() }} / {{ totalCount() }} erraten
                </span>
                <button
                  type="button"
                  (click)="showSummaryClicked.emit()"
                  class="ml-3 text-amber-400 hover:text-amber-300 font-semibold whitespace-nowrap cursor-pointer"
                >
                  Auswertung
                </button>
              </div>
            }

            <!-- Compact Live Feedback Strip -->
            @if (feedbackBanner(); as fb) {
              <div
                role="status"
                aria-live="polite"
                class="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[106px] md:top-[72px] z-40"
              >
                <div
                  class="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-950/95 border border-emerald-500/45 text-xs text-emerald-200 shadow-lg whitespace-nowrap"
                >
                  <mat-icon class="!text-[14px] !w-[14px] !h-[14px] text-emerald-400">
                    check_circle
                  </mat-icon>
                  <span class="font-mono text-emerald-300">{{ formatNum(fb.id) }}</span>
                  <span class="font-semibold text-white">{{ fb.nameDe }}</span>
                  <span class="font-mono tabular-nums text-emerald-300">
                    +{{ fb.totalPoints }} Pkt.
                  </span>
                  @if (fb.hintNote) {
                    <span class="hidden sm:inline text-amber-300">· {{ fb.hintNote }}</span>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Right Zone (Desktop): Utility Controls -->
          <div class="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              (click)="soundFx.toggleMute()"
              [attr.aria-label]="soundFx.muted() ? 'Ton einschalten' : 'Ton ausschalten'"
              [title]="soundFx.muted() ? 'Ton einschalten' : 'Ton ausschalten'"
              class="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#131A26] border border-slate-800 text-slate-300 hover:text-slate-100 hover:border-slate-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">
                {{ soundFx.muted() ? 'volume_off' : 'volume_up' }}
              </mat-icon>
            </button>

            @if (phase() === 'playing') {
              <button
                type="button"
                (click)="giveUpClicked.emit()"
                class="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#131A26] border border-slate-800 text-rose-300 hover:bg-rose-950/40 hover:border-rose-500/40 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">flag</mat-icon>
                <span>Aufgeben</span>
              </button>
            } @else {
              <button
                type="button"
                (click)="showSummaryClicked.emit()"
                class="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">emoji_events</mat-icon>
                <span>Auswertung</span>
              </button>
            }

            <button
              type="button"
              (click)="restartClicked.emit()"
              class="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">refresh</mat-icon>
              <span>Neues Spiel</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Thin Progress Bar along bottom border of sticky HUD -->
      <div class="h-0.5 w-full bg-slate-900 overflow-hidden">
        <div
          class="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-transform duration-300 ease-out origin-left"
          [style.transform]="'scaleX(' + progressRatio() + ')'"
        ></div>
      </div>
    </header>
  `,
})
export class GameHud implements OnInit {
  readonly soundFx = inject(SoundFx);

  readonly phase = input.required<GamePhase>();
  readonly solvedCount = input.required<number>();
  readonly totalCount = input.required<number>();
  readonly score = input.required<number>();
  readonly elapsedSeconds = input.required<number>();
  readonly focusedTileId = input<number | null>(null);
  readonly lastFeedback = input<MatchFeedback | null>(null);

  readonly guessTyped = output<{value: string; forceSubmit: boolean}>();
  readonly giveUpClicked = output<void>();
  readonly restartClicked = output<void>();
  readonly showSummaryClicked = output<void>();

  readonly guessControl = new FormControl('', {nonNullable: true});
  readonly guessInputEl = viewChild<ElementRef<HTMLInputElement>>('guessInput');

  readonly matchFlashActive = signal(false);
  readonly feedbackBanner = signal<MatchFeedback | null>(null);
  readonly deltaToast = signal<MatchFeedback | null>(null);

  private flashTimeout: ReturnType<typeof setTimeout> | null = null;
  private bannerTimeout: ReturnType<typeof setTimeout> | null = null;
  private lastFeedbackTimestamp = 0;

  readonly formattedTime = computed(() => formatTimer(this.elapsedSeconds()));

  readonly progressRatio = computed(() => {
    const total = this.totalCount();
    if (total <= 0) return 0;
    return Math.min(1, Math.max(0, this.solvedCount() / total));
  });

  readonly inputPlaceholder = computed(() => {
    const focused = this.focusedTileId();
    if (focused !== null) {
      return `Name für ${formatPokedexNumber(focused)} eingeben…`;
    }
    return 'Pokémon-Name eingeben…';
  });

  constructor() {
    effect(() => {
      const fb = this.lastFeedback();
      if (fb && fb.timestamp !== this.lastFeedbackTimestamp) {
        this.lastFeedbackTimestamp = fb.timestamp;
        this.guessControl.setValue('', {emitEvent: false});
        this.triggerMatchVisuals(fb);
      }
    });

    effect(() => {
      if (this.phase() === 'playing') {
        globalThis.setTimeout(() => {
          this.guessInputEl()?.nativeElement.focus();
        }, 40);
      }
    });
  }

  ngOnInit(): void {
    this.guessControl.valueChanges.subscribe((value) => {
      if (value.trim().length > 0) {
        this.guessTyped.emit({value, forceSubmit: false});
      }
    });
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    const val = this.guessControl.value.trim();
    if (val.length > 0) {
      this.guessTyped.emit({value: val, forceSubmit: true});
    }
  }

  clearInput(): void {
    this.guessControl.setValue('', {emitEvent: false});
    this.guessInputEl()?.nativeElement.focus();
  }

  focusInput(): void {
    this.guessInputEl()?.nativeElement.focus();
  }

  formatNum(id: number): string {
    return formatPokedexNumber(id);
  }

  private triggerMatchVisuals(fb: MatchFeedback): void {
    if (this.flashTimeout !== null) clearTimeout(this.flashTimeout);
    if (this.bannerTimeout !== null) clearTimeout(this.bannerTimeout);

    this.matchFlashActive.set(false);
    this.deltaToast.set(null);
    this.feedbackBanner.set(fb);

    globalThis.setTimeout(() => {
      this.matchFlashActive.set(true);
      this.deltaToast.set(fb);
    }, 10);

    this.flashTimeout = globalThis.setTimeout(() => {
      this.matchFlashActive.set(false);
      this.deltaToast.set(null);
    }, 1350);

    this.bannerTimeout = globalThis.setTimeout(() => {
      this.feedbackBanner.set(null);
    }, 2600);
  }
}
