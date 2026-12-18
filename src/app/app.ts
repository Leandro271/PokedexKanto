import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {MatIconModule} from '@angular/material/icon';
import {GameHud} from './components/game-hud';
import {HintDock} from './components/hint-dock';
import {PokemonTile} from './components/pokemon-tile';
import {SummaryModal} from './components/summary-modal';
import {TitleScreen} from './components/title-screen';
import {GameStore} from './game/game-store';
import {HintType, TileFilter} from './game/pokemon-types';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatIconModule,
    TitleScreen,
    GameHud,
    PokemonTile,
    HintDock,
    SummaryModal,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: {
    '(window:keydown)': 'onWindowKeydown($event)',
  },
})
export class App implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  readonly store = inject(GameStore);

  private readonly hudRef = viewChild(GameHud);

  readonly isGameSurfaceVisible = computed(() => {
    const p = this.store.phase();
    return p === 'playing' || p === 'gameover';
  });

  ngOnInit(): void {
    let autoStart = false;
    if (isPlatformBrowser(this.platformId)) {
      const params = new URLSearchParams(window.location.search);
      autoStart = params.get('autostart') === '1';
    }
    void this.store.initialize(autoStart);
  }

  onStartGame(): void {
    if (isPlatformBrowser(this.platformId)) {
      const active = document.activeElement;
      if (active instanceof HTMLElement) {
        active.blur();
      }
    }
    this.store.startGame();
  }

  onGuessTyped(event: {value: string; forceSubmit: boolean}): void {
    this.store.tryMatchInput(event.value, event.forceSubmit);
  }

  onTileClicked(id: number): void {
    this.store.focusTile(id);
  }

  onHintRequested(hint: HintType): void {
    this.store.requestHint(hint);
    this.hudRef()?.focusInput();
  }

  onFilterSelect(filter: TileFilter): void {
    this.store.setFilter(filter);
  }

  onWindowKeydown(event: KeyboardEvent): void {
    const phase = this.store.phase();

    if (phase === 'title' && (event.key === 'Enter' || event.key === ' ')) {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag !== 'BUTTON' && tag !== 'INPUT') {
        event.preventDefault();
        this.onStartGame();
      }
      return;
    }

    if (event.key === 'Escape') {
      if (this.store.showGiveUpConfirm()) {
        event.preventDefault();
        this.store.cancelGiveUp();
      } else if (this.store.showSummaryModal()) {
        event.preventDefault();
        this.store.closeSummaryModal();
      } else if (this.store.focusedTileId() !== null) {
        event.preventDefault();
        this.store.clearFocus();
      }
    }
  }
}
