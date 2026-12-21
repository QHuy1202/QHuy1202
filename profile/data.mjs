import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const config = JSON.parse(await readFile(root + 'profile/config.json', 'utf8'));
export const cache = root + 'profile/data/github.json';
export const day = 86400000;
export const iso = (t) => new Date(t).toISOString().slice(0, 10);

export function streaks(days) {
  let current = [],
    longest = [];
  for (const d of days) {
    if (current.length && Date.parse(d.date) - Date.parse(current.at(-1).date) !== day)
      current = [];
    if (d.count > 0) current.push(d);
    else current = [];
    if (current.length > longest.length) longest = current;
  }
  // An unfinished UTC day does not break yesterday's streak.
  if (days.length > 1 && days.at(-1).count === 0 && days.at(-1).date === iso(Date.now()))
    current = streaks(days.slice(0, -1)).current;
  return { current, longest };
}

// Use largest remainders so that the grid and the legend always agree.
export function percentages(sizes) {
  const all = Object.entries(sizes)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!all.length) return [];
  const total = all.reduce((s, [, v]) => s + v, 0);
  const grouped =
    all.length > 6
      ? [...all.slice(0, 5), ['Other', all.slice(5).reduce((s, [, v]) => s + v, 0)]]
      : all;
  const parts = grouped.map(([name, v]) => ({
    name,
    n: Math.floor((100 * v) / total),
    rest: (100 * v) % total,
  }));
  const missing = 100 - parts.reduce((s, p) => s + p.n, 0);
  for (const p of [...parts].sort((a, b) => b.rest - a.rest).slice(0, missing)) p.n++;
  return parts.filter((p) => p.n > 0);
}

// An explicitly labelled, deterministic fixture. Never written to the API cache.
export function example() {
  const start = Date.UTC(2025, 11, 22);
  let seed = 747;
  const days = Array.from({ length: 365 }, (_, i) => {
    seed = (seed * 16807) % 2147483647;
    const level =
      i >= 356 || (i >= 181 && i < 206) ? 1 + (seed % 4) : seed % 10 < 5 ? 0 : 1 + (seed % 4);
    return { date: iso(start + i * day), level, count: level * 2 };
  });
  return {
    sample: true,
    days,
    total: days.reduce((s, d) => s + d.count, 0),
    commits: 486,
    prs: 38,
    issues: 12,
    stars: 56,
    repos: 17,
    followers: 29,
    languages: { JavaScript: 42, TypeScript: 24, Dart: 14, Python: 11, HTML: 6, CSS: 3 },
  };
}
export async function loadData() {
  try {
    const data = JSON.parse(await readFile(cache, 'utf8'));
    if (data.username === config.username && data.days.length) return data;
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  console.log('Sample data: no matching GitHub snapshot.');
  return example();
}
