import test from 'node:test';
import assert from 'node:assert/strict';
import {KANTO_FALLBACK_ENTRIES} from './kanto-fallback';
import {
  EMPTY_HIGHSCORE,
  applyHintToTile,
  calculateBaseValueForTile,
  calculateHintPenalty,
  calculatePokemonPoints,
  calculateTimeBonus,
  createInitialTileMap,
  evaluateHighscore,
  findMatchingPokemon,
  formatInitialHint,
  formatPokedexNumber,
  formatTimer,
  normalizePokemonInput,
} from './pokemon-logic';
import {BASE_POKEMON_POINTS, MAX_TIME_BONUS, MIN_POKEMON_POINTS} from './pokemon-types';

test('kanto fallback contains all 151 unique entries in order', () => {
  assert.equal(KANTO_FALLBACK_ENTRIES.length, 151);
  assert.equal(KANTO_FALLBACK_ENTRIES[0].id, 1);
  assert.equal(KANTO_FALLBACK_ENTRIES[0].nameDe, 'Bisasam');
  assert.equal(KANTO_FALLBACK_ENTRIES[24].nameDe, 'Pikachu');
  assert.equal(KANTO_FALLBACK_ENTRIES[150].id, 151);
  assert.equal(KANTO_FALLBACK_ENTRIES[150].nameDe, 'Mew');
});

test('formatPokedexNumber and formatTimer format deterministically', () => {
  assert.equal(formatPokedexNumber(1), '#001');
  assert.equal(formatPokedexNumber(25), '#025');
  assert.equal(formatPokedexNumber(151), '#151');
  assert.equal(formatTimer(0), '00:00');
  assert.equal(formatTimer(65), '01:05');
  assert.equal(formatTimer(3661), '61:01');
});

test('normalizePokemonInput handles casing, umlauts, ß, accents and spaces', () => {
  assert.equal(normalizePokemonInput('  Bisasam  '), 'bisasam');
  assert.equal(normalizePokemonInput('TAUBOß'), 'tauboss');
  assert.equal(normalizePokemonInput('Nidoran männlich'), 'nidoranmaennlich');
  assert.equal(normalizePokemonInput('Nidoran♀'), 'nidoran♀');
  assert.equal(normalizePokemonInput('Pokémon'), 'pokemon');
});

test('findMatchingPokemon handles tolerant names, Nidoran pair, and focused prefix protection', () => {
  const tiles = createInitialTileMap(KANTO_FALLBACK_ENTRIES);

  // Case-insensitive match
  const m1 = findMatchingPokemon('bIsAsAm', KANTO_FALLBACK_ENTRIES, tiles, null);
  assert.equal(m1?.entry.id, 1);

  // Nidoran unlocks #029 first with a hint note for #032
  const nido1 = findMatchingPokemon('Nidoran', KANTO_FALLBACK_ENTRIES, tiles, null);
  assert.equal(nido1?.entry.id, 29);
  assert.ok(nido1?.hintNote?.includes('Nidoran♂'));

  // Mark #029 solved, second "nidoran" unlocks #032 without note
  const t29 = tiles.get(29)!;
  tiles.set(29, {...t29, solved: true});
  const nido2 = findMatchingPokemon('nidoran', KANTO_FALLBACK_ENTRIES, tiles, null);
  assert.equal(nido2?.entry.id, 32);
  assert.equal(nido2?.hintNote, undefined);

  // Prefix protection: when focused on #150 Mewtu, typing "mew" waits for full "mewtu"
  const deferred = findMatchingPokemon('mew', KANTO_FALLBACK_ENTRIES, tiles, 150, false);
  assert.equal(deferred, null);

  // Completing "mewtu" matches #150
  const mewtu = findMatchingPokemon('mewtu', KANTO_FALLBACK_ENTRIES, tiles, 150, false);
  assert.equal(mewtu?.entry.id, 150);

  // Without focus on #150, typing "mew" matches #151 immediately
  const mew = findMatchingPokemon('mew', KANTO_FALLBACK_ENTRIES, tiles, null, false);
  assert.equal(mew?.entry.id, 151);
});

test('formatInitialHint creates readable letter masks', () => {
  assert.equal(formatInitialHint('Bisasam'), 'B _ _ _ _ _ _');
  assert.equal(formatInitialHint('Mew'), 'M _ _');
  assert.equal(formatInitialHint('Nidoran♀'), 'N _ _ _ _ _ _ ♀');
});

test('scoring deducts hint penalties, respects minimum floor, and scales time bonus', () => {
  const noHints = {type: false, silhouette: false, initial: false};
  assert.equal(calculateHintPenalty(noHints), 0);
  assert.equal(calculateBaseValueForTile(noHints), BASE_POKEMON_POINTS);

  // Full time bonus within 3s window
  assert.equal(calculateTimeBonus(0), MAX_TIME_BONUS);
  assert.equal(calculateTimeBonus(3), MAX_TIME_BONUS);
  assert.ok(calculateTimeBonus(15) > 0 && calculateTimeBonus(15) < MAX_TIME_BONUS);
  assert.equal(calculateTimeBonus(35), 0);

  // Individual & combined hint deductions
  const allHints = {type: true, silhouette: true, initial: true};
  assert.equal(calculateHintPenalty(allHints), 65);
  assert.equal(calculateBaseValueForTile(allHints), 35);

  const pointsWithAllHintsSlow = calculatePokemonPoints(allHints, 40);
  assert.equal(pointsWithAllHintsSlow.basePoints, 35);
  assert.equal(pointsWithAllHintsSlow.timeBonus, 0);
  assert.equal(pointsWithAllHintsSlow.totalPoints, 35);
  assert.ok(pointsWithAllHintsSlow.totalPoints >= MIN_POKEMON_POINTS);

  // Apply hint helper is idempotent and does not affect solved tiles
  const tiles = createInitialTileMap(KANTO_FALLBACK_ENTRIES);
  const pikachuTile = tiles.get(25)!;
  const withType = applyHintToTile(pikachuTile, 'type');
  assert.equal(withType.hints.type, true);
  assert.equal(withType.hints.silhouette, false);
});

test('evaluateHighscore tracks best score and fastest full clear time', () => {
  const eval1 = evaluateHighscore(EMPTY_HIGHSCORE, 1200, 10, 151, 95);
  assert.equal(eval1.isNewBestScore, true);
  assert.equal(eval1.isNewBestTime, false);
  assert.equal(eval1.next.bestScore, 1200);
  assert.equal(eval1.next.bestFullClearTimeSeconds, null);

  // Lower score does not overwrite bestScore
  const eval2 = evaluateHighscore(eval1.next, 800, 8, 151, 50);
  assert.equal(eval2.isNewBestScore, false);
  assert.equal(eval2.next.bestScore, 1200);

  // Full 151 clear sets bestFullClearTimeSeconds and triggers isNewBestTime
  const eval3 = evaluateHighscore(eval2.next, 19500, 151, 151, 610);
  assert.equal(eval3.isNewBestScore, true);
  assert.equal(eval3.isNewBestTime, true);
  assert.equal(eval3.next.bestFullClearTimeSeconds, 610);

  // Faster full clear improves time even with lower score
  const eval4 = evaluateHighscore(eval3.next, 18000, 151, 151, 540);
  assert.equal(eval4.isNewBestScore, false);
  assert.equal(eval4.isNewBestTime, true);
  assert.equal(eval4.next.bestFullClearTimeSeconds, 540);
});
