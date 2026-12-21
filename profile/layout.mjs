import { config } from './data.mjs';
import { esc } from './svg.mjs';
const { projects, links, username, website } = config;
export const rows = [
  [['header', `${config.name} — ${config.role}, ${config.location}`, website]],
  [['about', config.about.map((a) => a.message + ' (' + a.date + ')').join(' • ')]],
  [['stack', 'Tools: ' + config.stack.join(', ')]],
  [
    ['stats', 'GitHub commits, pull requests, issues, stars and repositories'],
    ['languages', 'Language shares by repository bytes'],
  ],
  [['streak', 'Contribution calendar, current streak and longest streak for ' + username]],
  [['projects', 'Selected projects']],
  ...[0, 2].map((start) =>
    projects
      .slice(start, start + 2)
      .map((p, i) => ['project-' + (i + start + 1), p.name + ' — ' + p.description, p.url]),
  ),
  Object.entries(links).map(([name, href], i) => [
    'link-' + (i + 1),
    name + ' — ' + config.name,
    href,
  ]),
  [['footer', 'git push origin main — Everything up-to-date']],
];
export function link(body, href) {
  if (!href) return body;
  if (!/^(https:\/\/|mailto:)/.test(href)) throw Error('Invalid link: ' + href);
  return `<a href="${esc(href)}">${body}</a>`;
}
export const width = (n) => ({ 1: 100, 2: 49, 4: 23 })[n];
export function markdown() {
  return (
    '<!-- Generated from profile/config.json by npm run render -->\n\n' +
    rows
      .map((row) => {
        const pictures = row.map(([slug, alt, url]) => {
          const stem = './profile/cards/' + slug;
          return link(
            `<picture><source media="(prefers-color-scheme: dark)" srcset="${stem}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="${stem}-light.svg"><img src="${stem}-light.svg" width="${width(row.length)}%" alt="${esc(alt)}"></picture>`,
            url,
          );
        });
        return `<p align="center">\n  ${pictures.join('\n  ')}\n</p>`;
      })
      .join('\n\n') +
    '\n'
  );
}
