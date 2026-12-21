import sharp from 'sharp';
import * as icons from 'simple-icons';
import { config, root } from './data.mjs';

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9+#]/g, '');
const brands = new Map(
  Object.values(icons).flatMap((i) => [
    [norm(i.title), i.path],
    [norm(i.slug), i.path],
  ]),
);
const aliases = { css3: 'css', expressjs: 'express', email: 'gmail' };
const lines = {
  java: 'M8 13C3 14 6 16 12 16S21 13 17 13M5 17Q12 21 20 17M4 20Q12 24 21 20M9 12C2 6 17 6 12 1M13 12C9 8 17 8 17 5M18 11Q24 11 19 15',
  'c#': 'M20 6L12 2 3 7V17L12 22 20 18M12 9C4 4 4 20 12 15M16 9L15 16M20 9L19 16M14 11H22M14 14H22',
  linkedin: 'M2 2H22V22H2ZM6 10V18M6 6V6.5M10.5 10V18M10.5 14C10.5 9 18 8 18 14V18',
  default: 'M8 6L2 12 8 18M16 6L22 12 16 18M14 3L10 21',
  pin: 'M12 22S4 14 4 9A8 8 0 0 1 20 9Q20 14 12 22ZM15 9A3 3 0 1 1 9 9A3 3 0 1 1 15 9',
  arrow: 'M5 19L19 5M6 5H19V18',
  check: 'M3 12L9 18 21 5',
};
export function icon(name, x, y, size, color) {
  const key = norm(name),
    path = brands.get(aliases[key] || key);
  const body = path
    ? `<path fill="${color}" d="${path}"/>`
    : `<path d="${lines[key] || lines.default}" fill="none" stroke="${color}" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/>`;
  return `<g transform="translate(${x} ${y}) scale(${size / 24})">${body}</g>`;
}

// Each character encodes a 5-bit scanline, written as base-32 digits.
const alphabet = {
  A: 'ehhvhhh',
  B: 'uhhuhhu',
  C: 'fgggggf',
  D: 'uhhhhhu',
  E: 'vgguggv',
  F: 'vgguggg',
  G: 'fggnhhf',
  H: 'hhhvhhh',
  I: 'e44444e',
  J: '71111he',
  K: 'hikokih',
  L: 'ggggggv',
  M: 'hrllhhh',
  N: 'hpljhhh',
  O: 'ehhhhhe',
  P: 'uhhuggg',
  Q: 'ehhhlid',
  R: 'uhhukih',
  S: 'fgge11u',
  T: 'v444444',
  U: 'hhhhhhe',
  V: 'hhhhha4',
  W: 'hhhllrh',
  X: 'hha4ahh',
  Y: 'hha4444',
  Z: 'v1248gv',
  0: 'ehjlphe',
  1: '4c4444e',
  2: 'eh1248v',
  3: 'u11e11u',
  4: '26aiv22',
  5: 'vggu11u',
  6: 'egguhhe',
  7: 'v124888',
  8: 'ehhehhe',
  9: 'ehhf11e',
  '-': '000v000',
};
export function lettering(name) {
  const chars = Array.from(
    name.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replaceAll('Đ', 'D'),
  );
  if (!chars.length || chars.length > 8) throw Error('Use 1–8 letters in name.');
  const rows = Array.from({ length: 7 }, () => []);
  for (const ch of chars) {
    if (ch !== ' ' && !alphabet[ch]) throw Error('Unsupported pixel letter: ' + ch);
    rows.forEach((row, y) => {
      if (row.length) row.push(0);
      if (ch === ' ') row.push(0, 0);
      else for (let x = 4; x >= 0; x--) row.push((parseInt(alphabet[ch][y], 32) >> x) & 1);
    });
  }
  return rows;
}

function inside(x, y, polygon) {
  let keep = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[i],
      [c, d] = polygon[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) keep = !keep;
  }
  return keep;
}
export async function portrait() {
  const { file, crop, mask, backgroundTolerance = 24 } = config.photo;
  let pic = sharp(root + 'profile/' + file).autoOrient();
  if (crop) {
    const [left, top, width] = crop;
    pic = pic.extract({ left, top, width, height: width });
  }
  const data = await pic
    .resize(40, 40, { fit: 'cover', position: 'attention' })
    .toColourspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer();
  const pixels = Array.from({ length: 1600 }, (_, i) =>
    Array.from(data.subarray(4 * i, 4 * i + 4)),
  );
  const background = new Set();
  // Flood only edge-connected areas to keep light details inside the face.
  if (!mask && backgroundTolerance > 0) {
    for (const corner of [0, 39, 1560, 1599]) {
      const ref = pixels[corner],
        seen = new Set(),
        queue = [corner];
      while (queue.length) {
        const i = queue.pop();
        if (seen.has(i)) continue;
        seen.add(i);
        if (pixels[i].some((c, k) => Math.abs(c - ref[k]) > backgroundTolerance)) continue;
        background.add(i);
        if (i % 40) queue.push(i - 1);
        if (i % 40 < 39) queue.push(i + 1);
        if (i >= 40) queue.push(i - 40);
        if (i < 1560) queue.push(i + 40);
      }
    }
  }
  const luma = pixels.map(([r, g, b, a], i) =>
    a < 96 || background.has(i) || (mask && !inside((i % 40) + 0.5, Math.floor(i / 40) + 0.5, mask))
      ? null
      : 0.2126 * r + 0.7152 * g + 0.0722 * b,
  );
  const values = luma.filter((v) => v !== null).sort((a, b) => a - b);
  if (!values.length) throw Error('Photo mask is empty. Check photo.crop and backgroundTolerance.');
  const low = values[Math.floor(values.length * 0.025)],
    high = values[Math.floor(values.length * 0.975)];
  return luma.map((v) =>
    v === null
      ? null
      : Math.round(
          6 * Math.pow(Math.min(1, Math.max(0, (v - low) / Math.max(1, high - low))), 0.8),
        ),
  );
}

export const sprites = {
  mountains: [
    '0000000000000',
    '0000000003300',
    '0000000034430',
    '0000000034430',
    '0000400003300',
    '0004340000000',
    '0042244040000',
    '0433324434000',
    '4332333323400',
    '2222222222222',
    '0000111100000',
    '0011100011000',
  ],
  receipt: [
    '0034343434300',
    '0031111111300',
    '0031444411300',
    '0031111111300',
    '0031441141300',
    '0031111111300',
    '0031441141300',
    '0031111111300',
    '0031444441300',
    '0031111111300',
    '0034343434300',
  ],
  boxes: [
    '0000333330000',
    '0000321230000',
    '0000321230000',
    '0000322230000',
    '0000333330000',
    '0000000000000',
    '0444440333330',
    '0412140312130',
    '0412140312130',
    '0411140311130',
    '0444440333330',
  ],
  code: [
    '0000000030000',
    '0000000330000',
    '0004000304000',
    '0044003004400',
    '0440003000440',
    '4400033000044',
    '0440030000440',
    '0044030044000',
    '0004330004000',
    '0000300000000',
    '0000300000000',
  ],
};
