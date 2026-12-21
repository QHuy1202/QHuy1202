import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { root, config as c, loadData, streaks, percentages } from './data.mjs';
import { portrait, lettering, sprites, icon } from './art.mjs';
import { times, rect, sq, group, mix, wrap, canvas } from './svg.mjs';
import { rows, markdown } from './layout.mjs';

const out = root + 'profile/cards/';
await mkdir(out, { recursive: true });
if (
  c.about.length !== 4 ||
  !c.stack.length ||
  c.stack.length > 16 ||
  c.projects.length !== 4 ||
  Object.keys(c.links).length !== 4
)
  throw Error('Use four log entries, 1–16 tools, four projects and four links.');
const data = await loadData(),
  face = await portrait();
const format = (n) => n.toLocaleString('en-US');
const date = (d, year = false) =>
  new Date(d + 'T00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(year ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
const range = (days) =>
  days.length
    ? days.length === 1
      ? date(days[0].date, true)
      : date(days[0].date, days[0].date.slice(0, 4) !== days.at(-1).date.slice(0, 4)) +
        ' – ' +
        date(days.at(-1).date, true)
    : 'No active days';
const { current, longest } = streaks(data.days);
const count = (n, word) => format(n) + ' ' + word + (n === 1 ? '' : 's');
const languages = percentages(data.languages);
const sample = data.sample ? 'Sample data' : '';
const descriptions = c.projects.map((p) => wrap(p.description, 40));
const hProject = 196 + Math.max(3, ...descriptions.map((d) => d.length)) * 29;

for (const mode of ['light', 'dark']) {
  const theme = c.colors[mode],
    { card, border, text, muted, squares: p } = theme;
  const accent = p[4],
    bright = p[3],
    dark = mode === 'dark';
  const shades = [p[4], mix(p[4], p[3]), p[3], mix(p[3], p[2]), p[2], mix(p[2], p[1]), p[1]];
  const languageColors = [p[3], p[4], p[2], muted, p[1], text];
  async function draw(id, w, h, paint) {
    const title = rows.flat().find(([key]) => key === id)[1];
    const ctx = canvas(theme);
    const body = paint(ctx);
    const svg = await ctx.svg(w, h, title, body);
    await writeFile(out + id + '-' + mode + '.svg', svg);
  }
  await draw('header', 1280, 420, ({ t }) => {
    let s = '';
    const palette = dark ? [...shades].reverse() : shades;
    const wave = Array(79).fill('');
    face.forEach((level, i) => {
      const x = i % 40,
        y = Math.floor(i / 40);
      wave[x + y] += sq(
        31 + 9 * x,
        31 + 9 * y,
        7.7,
        level === null ? p[0] : palette[level],
        null,
        'pop',
        1.5,
      );
    });
    s += wave.map((band, i) => group(band, i * 14, 'ripple')).join('');
    s += group(
      icon('GitHub', 451, 45, 32, text) + t(496, 71, '@' + c.username, 24, muted, 'start', 666),
      30,
      'rise',
    );
    const letters = lettering(c.name),
      cols = letters[0].length;
    const pitch = Math.min(23, Math.floor(796 / cols)),
      n = pitch - 3;
    const gridWidth = Math.floor(796 / pitch);
    const top = 182 - (pitch * 7 - 3) / 2;
    let seed = 142;
    for (let x = 0; x < gridWidth; x++)
      for (let y = 0; y < 7; y++) {
        const X = 451 + x * pitch,
          Y = top + y * pitch;
        seed = (seed * 16807) % 2147483647;
        const col = seed % 13;
        s += sq(X, Y, n, col < 8 ? p[0] : col < 12 ? mix(p[0], p[1], 0.55) : p[1], (x + y) * 7);
        if (letters[y][x]) {
          const delay = 320 + (x * 1170) / gridWidth + y * 9;
          s += sq(X, Y, n, y > 4 ? accent : bright, delay, 'lit');
          s += `<g opacity="0" class="sweep" style="animation-delay:${Math.round(delay - 3250)}ms">${sq(X, Y, n, '#fff')}</g>`;
        }
      }
    s +=
      group(t(450, 317, c.role, 36, text, 'start', 784), 690, 'rise') +
      group(
        icon('pin', 450, 346, 26, accent) + t(490, 368, c.location, 24, muted, 'start', 600),
        930,
        'rise',
      );
    s += times(5, (i) => sq(1130 + i * 24, 55, 17, p[i], 200 + i * 105));
    return s;
  });
  await draw('about', 1280, 340, ({ heading, t }) => {
    let s = heading('git log --graph', 'About me');
    const x = 49;
    c.about.forEach(({ message, date }, i) => {
      const hash = createHash('sha1').update(message).digest('hex').slice(0, 7);
      const y = 115 + i * 59,
        delay = 180 + i * 350;
      if (i < 3) s += group(rect(x - 2, y, 4, 59, p[2]), delay, 'draw');
      s += sq(x - 10, y - 10, 20, i ? p[2] : bright, delay) + sq(x - 4, y - 4, 8, card, delay + 40);
      s += group(
        t(88, y + 8, hash, 23, accent) +
          (!i ? t(210, y + 8, '(HEAD -> main)', 22, accent) : '') +
          t(i ? 210 : 415, y + 8, message, 24, text, 'start', i ? 835 : 642) +
          t(1240, y + 8, date, 21, muted, 'end', 165),
        delay + 60,
        'rise',
      );
    });
    return s;
  });
  await draw('stack', 1280, 113 + Math.ceil(c.stack.length / 8) * 151, ({ heading, t }) => {
    let s = heading('Tech stack', 'Languages & tools');
    c.stack.forEach((name, i) => {
      const x = 42 + (i % 8) * 151,
        y = 87 + Math.floor(i / 8) * 151;
      s += group(
        rect(x, y, 139, 139, mix(card, p[0], 0.35), 14, border, 1.7) +
          icon(name, x + 44, y + 23, 51, accent) +
          t(x + 69.5, y + 111, name, 20, text, 'middle', 127),
        130 + i * 92,
        'flip',
      );
    });
    return s;
  });
  await draw('stats', 630, 420, ({ heading, t }) => {
    const values = [data.commits, data.prs, data.issues, data.stars, data.repos];
    const labels = ['Commits', 'PRs', 'Issues', 'Stars', 'Repos'];
    const max = Math.log1p(Math.max(1, ...values));
    let s = heading('GitHub stats', sample, 630);
    values.forEach((v, i) => {
      const n = v ? Math.max(1, Math.round((12 * Math.log1p(v)) / max)) : 0,
        x = 86 + i * 114;
      for (let j = 0; j < 12; j++)
        for (let k = 0; k < 4; k++) {
          const X = x - 36 + k * 19,
            Y = 316 - j * 18;
          s += sq(X, Y, 15, p[0]);
          if (j < n)
            s += sq(
              X,
              Y,
              15,
              p[j === n - 1 ? 4 : j >= n * 0.45 ? 3 : 2],
              90 + i * 102 + j * 83 + k * 29,
              'drop',
            );
        }
      s += group(
        t(x, 321 - n * 18, format(v), 25, accent, 'middle', 103) +
          t(x, 365, labels[i], 21, text, 'middle'),
        n * 80 + i * 95,
        'rise',
      );
    });
    return (
      s +
      group(
        t(315, 399, 'Past year · Stars and repos as of today', 17, muted, 'middle', 560),
        470,
        'rise',
      )
    );
  });
  await draw('languages', 630, 420, ({ heading, t }) => {
    let s = heading('Languages', sample, 630);
    const cells = languages.flatMap(({ n }, i) => Array(n).fill(languageColors[i]));
    s += times(100, (i) =>
      sq(
        36 + (i % 10) * 26,
        106 + Math.floor(i / 10) * 26,
        22,
        cells[i] || p[0],
        125 + i * 15,
        'pop',
        4,
      ),
    );
    if (!languages.length) return s + t(330, 240, 'No code yet', 24, muted);
    languages.forEach(({ name, n }, i) => {
      const y = 242 - (languages.length - 1) * 22 + i * 44;
      s +=
        sq(329, y - 17, 18, languageColors[i], i * 174) +
        group(
          t(360, y, name, 21, text, 'start', 166) + t(595, y, n + '%', 22, text, 'end'),
          i * 174 + 100,
          'rise',
        );
    });
    return (
      s + group(t(315, 399, '1 square = 1% of code by size', 17, muted, 'middle'), 340, 'rise')
    );
  });
  await draw('streak', 1280, 387, ({ heading, t }) => {
    const { days } = data;
    const start = new Date(days[0].date + 'T00:00Z').getUTCDay();
    let s = heading('Contributions', sample || count(data.followers, 'follower'));
    const pitch = 16,
      left = 37,
      top = 140,
      high = new Map(longest.map((d, i) => [d.date, i]));

    days.forEach(({ date: d, level }, i) => {
      const col = Math.floor((i + start) / 7),
        row = (i + start) % 7,
        x = left + col * pitch,
        y = top + row * pitch;
      if (d.endsWith('-01') && col < 52) {
        s += group(t(x, 119, date(d).split(' ')[0], 18, muted), col * 20, 'rise');
      }
      s += sq(x, y, 13, p[level], col * 19 + row * 26);
      if (high.has(d)) {
        const delay = 1210 + (high.get(d) * 1050) / longest.length;
        s += group(
          rect(x - 1, y - 1, 15, 15, text, 2) + sq(x + 1.5, y + 1.5, 10, bright),
          delay,
          'streak',
        );
      }
    });
    s += group(
      t(left, 311, 'Less', 19, muted) +
        times(5, (i) => sq(left + 62 + i * 22, 296, 16, p[i], i * 100)) +
        t(left + 180, 311, 'More', 19, muted) +
        rect(674, 296, 17, 17, text) +
        sq(677, 299, 11, bright) +
        t(705, 311, 'Longest streak', 19, muted),
      350,
      'rise',
    );
    s += rect(922, 89, 2, 260, border);
    [
      [count(data.total, 'contribution'), range(days)],
      ['Current · ' + count(current.length, 'day'), range(current)],
      ['Longest · ' + count(longest.length, 'day'), range(longest)],
    ].forEach(([value, span], i) => {
      const y = 123 + i * 93;
      s += group(
        t(954, y, value, 25, i === 2 ? accent : text, 'start', 295) +
          t(954, y + 30, span, 19, muted, 'start', 295),
        i * 400 + 200,
        'rise',
      );
    });
    return s;
  });
  await draw('projects', 1280, 92, ({ heading }) =>
    heading('Selected projects', 'Personal & team repositories'),
  );
  for (const [i, proj] of c.projects.entries()) {
    await draw('project-' + (i + 1), 630, hProject, ({ t }) => {
      let s = '';
      const art = sprites[proj.art] || sprites.code;
      art.forEach((line, r) =>
        [...line].forEach((v, col) => {
          if (v !== '0') s += sq(31 + col * 5, 25 + r * 5, 4.5, p[v], (r + col) * 42, 'pop', 0.7);
        }),
      );
      s += group(
        t(114, 65, proj.name, 28, text, 'start', 431) + icon('arrow', 567, 37, 30, accent),
        90,
        'rise',
      );
      descriptions[i].forEach((line, r) => {
        s += group(t(33, 125 + r * 29, line, 23, muted), 300 + 130 * r, 'rise');
      });
      const y = hProject - 47;
      s += group(
        sq(34, y - 14, 16, bright) + t(62, y, proj.language, 20, text, 'start', 141),
        600,
        'rise',
      );
      let x = 598;
      const len = proj.tags.reduce((n, tag) => n + tag.length, 0),
        font = Math.min(18, Math.floor((385 - 32 * proj.tags.length) / (0.61 * len)));
      [...proj.tags].reverse().forEach((tag, j) => {
        const w = Math.ceil(tag.length * font * 0.61) + 24;
        x -= w;
        s += group(
          rect(x, y - 24, w, 35, p[0], 7) + t(x + w / 2, y, tag, font, accent, 'middle'),
          750 + j * 120,
          'pop',
        );
        x -= 8;
      });
      return s;
    });
  }
  for (const [i, label] of Object.keys(c.links).entries()) {
    await draw(
      'link-' + (i + 1),
      294,
      96,
      ({ t }) =>
        group(icon(label, 27, 29, 38, accent), 110, 'flip') +
        group(
          t(84, 57, label, 25, text, 'start', 154) + icon('arrow', 245, 36, 22, muted),
          320,
          'rise',
        ),
    );
  }
  await draw('footer', 1280, 118, ({ t }) => {
    return (
      group(t(35, 69, '$', 28, accent) + t(70, 69, 'git push origin main', 25), 30, 'rise') +
      times(
        26,
        (i) =>
          sq(419 + i * 18, 52, 14, p[0]) +
          sq(419 + i * 18, 52, 14, p[i < 7 ? 2 : i < 21 ? 3 : 4], 150 + i * 58),
      ) +
      group(
        icon('check', 924, 44, 30, accent) + t(969, 68, 'Everything up-to-date', 21, muted),
        1780,
        'rise',
      )
    );
  });
}
await writeFile(root + 'README.md', markdown());
console.log('Rendered ' + rows.flat().length * 2 + ' SVGs and README.md.');
