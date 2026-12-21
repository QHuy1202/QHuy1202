import { mkdir, writeFile, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { cache, config, day, iso } from './data.mjs';

const token = process.env.GITHUB_TOKEN?.trim();
if (!token) {
  console.log(
    'GITHUB_TOKEN is not set. Keeping any existing snapshot, otherwise using labelled sample data.',
  );
  process.exit(0);
}

async function graphql(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(errors.map((e) => e.message).join('\n'));
  return data;
}
const summary = `query Profile($login:String!,$from:DateTime!,$to:DateTime!){
 user(login:$login){
  followers{totalCount}
  contributionsCollection(from:$from,to:$to){
   totalCommitContributions totalPullRequestContributions totalIssueContributions
   contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}
  }
 }
}`;
const repositories = `query Repositories($login:String!,$cursor:String){
 user(login:$login){
  repositories(first:40, after:$cursor, privacy:PUBLIC, ownerAffiliations:[OWNER],orderBy:{field:NAME,direction:ASC}){
    pageInfo{hasNextPage endCursor}
    nodes{id stargazerCount languages(first:100){pageInfo{hasNextPage endCursor} edges{size node{name}}}}
  }
 }
}`;
const moreLanguages = `query Languages($id:ID!,$cursor:String!){
 node(id:$id){...on Repository{languages(first:100,after:$cursor){pageInfo{hasNextPage endCursor} edges{size node{name}}}}}
}`;
const login = config.username;
const now = new Date();
const from = iso(now.getTime() - 364 * day) + 'T00:00:00Z';
const { user } = await graphql(summary, { login, from, to: now.toISOString() });
if (!user) throw new Error('Unknown GitHub account.');
const cc = user.contributionsCollection;
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const days = cc.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays)
  .filter((d) => d.date >= from.slice(0, 10) && d.date <= iso(now))
  .map((d) => ({
    date: d.date,
    count: d.contributionCount,
    level: levels.indexOf(d.contributionLevel),
  }));
if (!days.length || days.some((d) => d.level < 0))
  throw new Error('Incomplete contribution calendar.');
let cursor = null,
  stars = 0,
  repos = 0;
const languages = Object.create(null);
do {
  const page = (await graphql(repositories, { login, cursor })).user.repositories;
  for (const repo of page.nodes) {
    repos++;
    stars += repo.stargazerCount;
    let batch = repo.languages;
    while (batch) {
      for (const { size, node } of batch.edges)
        languages[node.name] = (languages[node.name] ?? 0) + size;
      if (!batch.pageInfo.hasNextPage) break;
      batch = (await graphql(moreLanguages, { id: repo.id, cursor: batch.pageInfo.endCursor })).node
        .languages;
    }
  }
  cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (cursor);
const output = {
  username: login,
  days,
  total: cc.contributionCalendar.totalContributions,
  commits: cc.totalCommitContributions,
  prs: cc.totalPullRequestContributions,
  issues: cc.totalIssueContributions,
  stars,
  repos,
  followers: user.followers.totalCount,
  languages,
};
await mkdir(dirname(cache), { recursive: true });
await writeFile(cache + '.tmp', JSON.stringify(output, null, 2) + '\n');
await rename(cache + '.tmp', cache);
console.log(`Fetched ${days.length} days and ${repos} public repositories for ${login}.`);
