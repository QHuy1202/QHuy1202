import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';
import { root } from './data.mjs';
import { icon } from './art.mjs';

export const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
export const rect = (x, y, w, h, c, r = 2, stroke = 'none', sw = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${stroke}" stroke-width="${sw}"/>`;
// Begin in the holding phase so static thumbnails show complete cards.
export const group = (s, delay = 0, k = 'pop') =>
  `<g class="${k}" style="animation-delay:${Math.round(delay - 3250)}ms">${s}</g>`;
export const sq = (x, y, n, color, ms, k = 'pop', r = 2) =>
  `<rect x="${x}" y="${y}" width="${n}" height="${n}" rx="${r}" fill="${color}"${ms == null ? '' : ` class="${k}" style="animation-delay:${Math.round(ms - 3250)}ms"`}/>`;
export function mix(a, b, f = 0.5) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
export function wrap(s, limit) {
  const lines = [''];
  for (let word of s.split(/\s+/)) {
    if ((lines.at(-1) + ' ' + word).trim().length > limit && lines.at(-1)) lines.push('');
    while (word.length > limit) {
      lines[lines.length - 1] = word.slice(0, limit);
      word = word.slice(limit);
      lines.push('');
    }
    lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim();
  }
  return lines;
}
const fonts = new Map();
async function embedded(chars) {
  const sorted = [...chars].sort().join('');
  if (fonts.has(sorted)) return fonts.get(sorted);
  const sets = { latin: '', vietnamese: '', 'latin-ext': '', cyrillic: '', greek: '' };
  for (const ch of sorted) {
    const cp = ch.codePointAt(0);
    const set = /[ĂăĐđĨĩŨũƠơƯư\u1ea0-\u1ef9₫]/u.test(ch)
      ? 'vietnamese'
      : cp <= 255 || cp >= 0x2000
        ? 'latin'
        : cp >= 0x400 && cp <= 0x45f
          ? 'cyrillic'
          : cp >= 0x370 && cp < 0x400
            ? 'greek'
            : 'latin-ext';
    sets[set] += ch;
  }
  let css = '';
  for (const [set, glyphs] of Object.entries(sets)) {
    if (!glyphs) continue;
    const font = await readFile(
      root + `node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-${set}-600-normal.woff2`,
    );
    const small = await subsetFont(font, glyphs, { targetFormat: 'woff2' });
    const range = Array.from(glyphs, (c) => 'U+' + c.codePointAt(0).toString(16)).join(',');
    css += `@font-face{font-family:'JetBrains Mono';src:url(data:font/woff2;base64,${small.toString('base64')}) format('woff2');unicode-range:${range};font-weight:600}`;
  }
  fonts.set(sorted, css);
  return css;
}
export function canvas(theme) {
  const { card, border, text, muted, squares: p } = theme;
  const chars = new Set();
  function t(x, y, content, size = 24, c = text, anchor = 'start', max = Infinity) {
    const s = String(content).normalize('NFC');
    for (const ch of s) chars.add(ch);
    const fit = Math.min(size, Math.floor(max / (0.61 * s.length)));
    return `<text x="${x}" y="${y}" fill="${c}" font-size="${fit}" text-anchor="${anchor}">${esc(s)}</text>`;
  }
  function heading(title, meta = '', w = 1280) {
    const mark = times(4, (i) =>
      sq(36 + (i % 2) * 14, 32 + Math.floor(i / 2) * 14, 11, p[[4, 2, 3, 1][i]], i * 90),
    );
    return mark + group(t(78, 56, title, 31) + t(w - 36, 54, meta, 20, muted, 'end'), 80, 'rise');
  }
  async function svg(w, h, title, content) {
    const css = `
 text{font-family:'JetBrains Mono',monospace;font-weight:600;font-variant-ligatures:none}
 @media (prefers-reduced-motion:no-preference){
 .ripple,.pop,.flip,.rise,.drop,.draw,.lit,.streak,.sweep{transform-box:fill-box;transform-origin:center;animation:pop 12s both infinite}
 .ripple{animation-name:ripple}.flip{animation-name:flip}.drop{animation-name:drop}.rise{animation-name:rise}.draw{animation-name:draw;transform-origin:center top}
 .lit{animation-name:lit}.streak{animation-name:streak}.sweep{animation-name:sweep}
 }
 @keyframes pop{0%,1%,84%,100%{opacity:0;transform:scale(.12)}3%{opacity:1;transform:scale(1.13)}4%,79%{opacity:1;transform:scale(1)}}
 @keyframes drop{0%,1%{opacity:0;transform:translateY(-42px)}4%,79%{opacity:1;transform:none}84%,100%{opacity:0;transform:translateY(5px)}}
 @keyframes rise{0%,1%,84%,100%{opacity:0;transform:translateY(8px)}5%,79%{opacity:1;transform:none}}
 @keyframes ripple{0%,1%,84%,100%{opacity:0;transform:translate(-4px,-4px)}3%{opacity:1;transform:translate(1px,1px)}4%,79%{opacity:1;transform:none}}
 @keyframes flip{0%,1%,84%,100%{opacity:0;transform:perspective(600px) rotateY(88deg)}6%,79%{opacity:1;transform:none}}
 @keyframes draw{0%,1%,84%,100%{transform:scaleY(0)}5%,79%{transform:scaleY(1)}}
 @keyframes lit{0%,1%,84%,100%{opacity:0;transform:scale(.35)}4%,79%{opacity:1;transform:none}}
 @keyframes sweep{0%,7%,14%,100%{opacity:0}10%{opacity:.56}}
 @keyframes streak{0%,1%,81%,100%{opacity:0;transform:scale(.45)}2%{opacity:1;transform:scale(1.18)}4%,77%{opacity:1;transform:scale(1)}}
 @media (prefers-reduced-motion:reduce){*{animation:none!important}}
 `;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${esc(title)}</title><style>${await embedded(chars)}${css}</style>${rect(1, 1, w - 2, h - 2, card, 24, border, 2)}${content}</svg>\n`;
  }
  return { t, heading, svg, icon };
}
