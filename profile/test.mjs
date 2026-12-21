import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percentages, streaks, day, iso } from './data.mjs';
import { lettering, portrait } from './art.mjs';
test('largest remainders preserve all 100 squares', () => {
  for (const sizes of [
    { A: 1, B: 1, C: 1 },
    { A: 95, B: 4, C: 1 },
    { A: 1, B: 1, C: 1, D: 1, E: 1, F: 1, G: 1 },
  ]) {
    const items = percentages(sizes);
    assert.equal(
      items.reduce((s, x) => s + x.n, 0),
      100,
    );
    assert.ok(items.length <= 6);
  }
  assert.deepEqual(percentages({}), []);
});
test('streaks reset on zeroes and handle an unfinished day', () => {
  const now = Date.now();
  const days = [1, 2, 3, 0, 5, 0].map((count, i) => ({ date: iso(now - (5 - i) * day), count }));
  const { longest, current } = streaks(days);
  assert.equal(longest.length, 3);
  assert.equal(current.length, 1);
  assert.equal(streaks(days.slice(0, 4)).current.length, 0);
  assert.equal(streaks([]).longest.length, 0);
});
test('portrait and name grids', async () => {
  const photo = await portrait();
  assert.equal(photo.length, 1600);
  assert.ok(photo.every((x) => x === null || (Number.isInteger(x) && x >= 0 && x < 7)));
  assert.equal(lettering('Huy').length, 7);
  assert.equal(lettering('ABCDEFGH')[0].length, 47);
});
