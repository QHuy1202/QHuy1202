import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { SaxesParser } from 'saxes';
import sharp from 'sharp';
import { rows, markdown } from './layout.mjs';
import { root, loadData } from './data.mjs';
const dir = root + 'profile/cards/';
const data = await loadData();
const files = await readdir(dir);
const readme = await readFile(root + 'README.md', 'utf8');
assert.equal(readme, markdown(), 'Run npm run render to update README.md');
const ids = rows.flat().map(([id]) => id);
assert.equal(ids.length, 16);
assert.equal(files.filter((f) => f.endsWith('.svg')).length, 32);
assert.equal((readme.match(/<img [^>]*alt="[^"]+"/g) || []).length, 16);
for (const row of rows)
  for (const [id] of row)
    for (const mode of ['light', 'dark']) {
      const filename = id + '-' + mode + '.svg';
      const svg = await readFile(dir + filename, 'utf8');
      const parser = new SaxesParser({ xmlns: true });
      let first = true;
      parser.on('opentag', (tag) => {
        if (first) assert.equal(tag.name, 'svg', filename);
        first = false;
        assert.equal(tag.uri, 'http://www.w3.org/2000/svg');
        assert.ok(
          ['svg', 'title', 'style', 'text', 'g', 'rect', 'path'].includes(tag.name),
          filename,
        );
        for (const a of Object.keys(tag.attributes)) assert.doesNotMatch(a, /^on|href$/i);
      });
      parser.write(svg).close();
      assert.doesNotMatch(
        svg.replace(/base64,[a-zA-Z0-9+\/=]+/g, 'base64,'),
        /NaN|Infinity|undefined|@import|:hover|url\((?!data:font\/woff2;base64,)/i,
        filename,
      );
      assert.match(svg, /JetBrains Mono/);
      assert.match(svg, /data:font\/woff2;base64,d09GMg/);
      assert.match(svg, /@keyframes/);
      assert.match(svg, /prefers-reduced-motion:reduce/);
      assert.equal(
        svg.includes('Sample data'),
        Boolean(data.sample) && ['stats', 'languages', 'streak'].includes(id),
        filename,
      );
      const { info } = await sharp(Buffer.from(svg)).png().toBuffer({ resolveWithObject: true });
      assert.equal(info.width, { 1: 1280, 2: 630, 4: 294 }[row.length]);
      if (id === 'header') assert.equal(info.height, 420);
    }
console.log('All 32 SVGs passed XML, asset, sample label and image decode checks.');
