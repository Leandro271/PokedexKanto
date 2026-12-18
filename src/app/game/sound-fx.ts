import {Injectable, PLATFORM_ID, inject, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';

const MUTE_STORAGE_KEY = 'pokedex151_muted_v1';

@Injectable({providedIn: 'root'})
export class SoundFx {
  private readonly platformId = inject(PLATFORM_ID);
  private ctx: AudioContext | null = null;

  readonly muted = signal(false);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      try {
        this.muted.set(window.localStorage.getItem(MUTE_STORAGE_KEY) === '1');
      } catch {
        // Ignore storage errors
      }
    }
  }

  toggleMute(): void {
    const next = !this.muted();
    this.muted.set(next);
    if (isPlatformBrowser(this.platformId)) {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
    }
  }

  playRevealChime(isFastStreak: boolean): void {
    if (this.muted()) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const baseFreq = isFastStreak ? 587.33 : 523.25; // D5 or C5
    this.scheduleTone(ctx, baseFreq, now, 0.09, 0.08, 'triangle');
    this.scheduleTone(ctx, baseFreq * 1.5, now + 0.065, 0.16, 0.09, 'sine');
  }

  playHintTone(): void {
    if (this.muted()) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.scheduleTone(ctx, 440, now, 0.07, 0.05, 'sine');
    this.scheduleTone(ctx, 370, now + 0.055, 0.09, 0.04, 'sine');
  }

  playVictoryFanfare(): void {
    if (this.muted()) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      this.scheduleTone(ctx, freq, now + idx * 0.1, 0.22, 0.08, 'triangle');
    });
  }

  playGiveUpTone(): void {
    if (this.muted()) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.scheduleTone(ctx, 349.23, now, 0.14, 0.06, 'sine');
    this.scheduleTone(ctx, 293.66, now + 0.12, 0.2, 0.05, 'sine');
  }

  private getContext(): AudioContext | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) {
      return null;
    }
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private scheduleTone(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    gainPeak: number,
    type: OscillatorType,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}
