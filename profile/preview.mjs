import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { root, config } from './data.mjs';
import { rows, link, width } from './layout.mjs';
import { esc } from './svg.mjs';

async function preview() {
  let views = '';
  for (const mode of ['light', 'dark']) {
    let panel = '';
    for (const row of rows) {
      const images = await Promise.all(
        row.map(async ([id, alt, url]) => {
          const bytes = await readFile(root + `profile/cards/${id}-${mode}.svg`);
          const img = `<img alt="${esc(alt)}" src="data:image/svg+xml;base64,${bytes.toString('base64')}">`;
          return `<div style="width:${width(row.length)}%">${link(img, url)}</div>`;
        }),
      );
      panel += '<div class="row">' + images.join('') + '</div>';
    }
    views += `<section id="${mode}"><h2>${mode === 'light' ? 'Light' : 'Dark'} <span> / README.md</span></h2>${panel}</section>`;
  }
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${esc(config.username)} · README preview</title>
 <style>
 *{box-sizing:border-box}html{scroll-padding-top:75px}body{margin:0;background:#eaeef2;font:15px ui-monospace,monospace;color:#24292f}
 nav{display:flex;position:sticky;top:0;z-index:1;justify-content:center;gap:20px;background:#0d1117;color:white;padding:18px}
 nav a{color:#fff} nav b{margin-right:min(28vw,440px)}main{max-width:896px;margin:auto}
 section{margin:24px 0;padding:32px;border:1px solid #d0d7de;background:#fff;border-radius:10px}#dark{background:#0d1117;color:#f0f6fc;border-color:#30363d}
 h2{margin:0 0 24px;font-size:15px}h2 span{opacity:.7;font-weight:400}
 .row{display:flex;justify-content:center;gap:.6%;align-items:start}.row+.row{margin-top:16px}img,a{display:block}img{width:100%;height:auto}
 @media(max-width:700px){section{padding:12px;margin:10px auto}.row+.row{margin-top:7px}nav{gap:12px;font-size:13px}nav b{margin-right:auto}}
 </style><nav><b>${esc(config.username)} / Preview</b><a href="#light">Light</a><a href="#dark">Dark</a></nav><main>${views}</main></html>`;
}
if (process.argv[2] === '--export') {
  await writeFile(process.argv[3] || root + 'preview.html', await preview());
} else {
  const port = Number(process.env.PORT || 4173);
  createServer(async (req, res) => {
    if (req.url !== '/') {
      res.writeHead(404);
      res.end();
      return;
    }
    try {
      const page = await preview();
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(page);
    } catch (e) {
      console.error(e);
      res.writeHead(500);
      res.end('Render cards first.');
    }
  }).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
}
