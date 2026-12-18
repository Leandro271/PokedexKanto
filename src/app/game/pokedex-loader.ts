import {Injectable, PLATFORM_ID, inject, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {KANTO_FALLBACK_ENTRIES, getFallbackEntryById} from './kanto-fallback';
import {PokemonEntry} from './pokemon-types';

const CACHE_KEY = 'pokedex151_gen1_cache_v1';
const TOTAL_GEN1 = 151;
const BATCH_SIZE = 18;
const REQUEST_TIMEOUT_MS = 5000;

interface PokeApiPokemonResponse {
  id: number;
  types?: {slot: number; type: {name: string}}[];
  sprites?: {
    other?: {
      'official-artwork'?: {
        front_default?: string | null;
      };
    };
  };
}

interface PokeApiSpeciesResponse {
  id: number;
  names?: {name: string; language: {name: string}}[];
}

@Injectable({providedIn: 'root'})
export class PokedexLoader {
  private readonly platformId = inject(PLATFORM_ID);

  readonly loadedCount = signal(0);
  readonly totalCount = signal(TOTAL_GEN1);
  readonly isLoading = signal(false);
  readonly usedOfflineFallback = signal(false);
  readonly loadError = signal<string | null>(null);

  async loadAll(): Promise<readonly PokemonEntry[]> {
    if (!isPlatformBrowser(this.platformId)) {
      return KANTO_FALLBACK_ENTRIES;
    }

    const cached = this.readCache();
    if (cached) {
      this.loadedCount.set(TOTAL_GEN1);
      this.isLoading.set(false);
      this.usedOfflineFallback.set(false);
      return cached;
    }

    this.isLoading.set(true);
    this.loadedCount.set(0);
    this.loadError.set(null);
    this.usedOfflineFallback.set(false);

    const results: PokemonEntry[] = new Array<PokemonEntry>(TOTAL_GEN1);
    let consecutiveBatchFailures = 0;
    let totalFailed = 0;

    for (let start = 1; start <= TOTAL_GEN1; start += BATCH_SIZE) {
      const batchIds: number[] = [];
      for (let id = start; id < start + BATCH_SIZE && id <= TOTAL_GEN1; id++) {
        batchIds.push(id);
      }

      // If network is clearly unreachable after first batch, switch smoothly to fallback data
      if (consecutiveBatchFailures >= 1 && totalFailed >= BATCH_SIZE) {
        for (const id of batchIds) {
          results[id - 1] = getFallbackEntryById(id);
        }
        this.loadedCount.set(Math.min(TOTAL_GEN1, start + BATCH_SIZE - 1));
        this.usedOfflineFallback.set(true);
        continue;
      }

      let batchFailedCount = 0;
      await Promise.all(
        batchIds.map(async (id) => {
          try {
            const entry = await this.fetchSinglePokemon(id);
            results[id - 1] = entry;
          } catch {
            batchFailedCount++;
            totalFailed++;
            results[id - 1] = getFallbackEntryById(id);
          } finally {
            this.loadedCount.update((n) => Math.min(TOTAL_GEN1, n + 1));
          }
        }),
      );

      if (batchFailedCount === batchIds.length) {
        consecutiveBatchFailures++;
      } else {
        consecutiveBatchFailures = 0;
      }
    }

    if (totalFailed === 0) {
      this.writeCache(results);
    } else if (totalFailed > 20) {
      this.usedOfflineFallback.set(true);
    }

    this.isLoading.set(false);
    return results;
  }

  private async fetchSinglePokemon(id: number): Promise<PokemonEntry> {
    const [pokemonRes, speciesRes] = await Promise.all([
      this.fetchWithTimeout(`https://pokeapi.co/api/v2/pokemon/${id}`),
      this.fetchWithTimeout(`https://pokeapi.co/api/v2/pokemon-species/${id}`),
    ]);

    if (!pokemonRes.ok || !speciesRes.ok) {
      throw new Error(`PokéAPI error for #${id}`);
    }

    const [pokemonData, speciesData] = (await Promise.all([
      pokemonRes.json(),
      speciesRes.json(),
    ])) as [PokeApiPokemonResponse, PokeApiSpeciesResponse];

    const fallback = getFallbackEntryById(id);
    const germanName =
      speciesData.names?.find((entry) => entry.language.name === 'de')?.name ??
      fallback.nameDe;

    const types =
      pokemonData.types && pokemonData.types.length > 0
        ? [...pokemonData.types]
            .sort((a, b) => a.slot - b.slot)
            .map((t) => t.type.name)
        : [...fallback.types];

    const artworkUrl =
      pokemonData.sprites?.other?.['official-artwork']?.front_default ??
      fallback.artworkUrl;

    return {
      id,
      nameDe: germanName,
      types,
      artworkUrl,
    };
  }

  private async fetchWithTimeout(url: string): Promise<Response> {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, {signal: controller.signal});
    } finally {
      globalThis.clearTimeout(timer);
    }
  }

  private readCache(): PokemonEntry[] | null {
    try {
      const raw = window.localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed) || parsed.length !== TOTAL_GEN1) {
        return null;
      }
      const first = parsed[0] as Partial<PokemonEntry>;
      if (typeof first?.id !== 'number' || typeof first?.nameDe !== 'string') {
        return null;
      }
      return parsed as PokemonEntry[];
    } catch {
      return null;
    }
  }

  private writeCache(entries: PokemonEntry[]): void {
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota errors
    }
  }
}
