import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_DIR = path.join(ROOT, 'profile', 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    followers {
      totalCount
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: STARGAZERS, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            contributionCount
            date
            weekday
          }
        }
      }
    }
  }
}
`;

function allocatePercentages(entries, maxBuckets = 5) {
  const positive = entries.filter((e) => e.bytes > 0).sort((a, b) => b.bytes - a.bytes);
  if (positive.length === 0) return [];

  let buckets = positive.slice(0, maxBuckets);
  if (positive.length > maxBuckets) {
    const restBytes = positive.slice(maxBuckets).reduce((sum, item) => sum + item.bytes, 0);
    if (restBytes > 0) {
      buckets = [...positive.slice(0, maxBuckets - 1), { name: 'Other', bytes: restBytes }];
    }
  }

  const totalBytes = buckets.reduce((sum, item) => sum + item.bytes, 0);
  const raw = buckets.map((item) => {
    const exact = (item.bytes / totalBytes) * 100;
    return {
      name: item.name,
      bytes: item.bytes,
      exact,
      pct: Math.floor(exact),
      rem: exact - Math.floor(exact)
    };
  });

  let remaining = 100 - raw.reduce((sum, item) => sum + item.pct, 0);
  const byRemainder = [...raw].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < byRemainder.length && remaining > 0; i += 1) {
    byRemainder[i].pct += 1;
    remaining -= 1;
  }

  return raw
    .filter((item) => item.pct > 0)
    .map(({ name, bytes, pct }) => ({ name, bytes, pct }));
}

function computeStreaks(days) {
  if (!days.length) {
    return {
      totalContributions: 0,
      currentStreak: 0,
      currentStart: null,
      currentEnd: null,
      longestStreak: 0,
      longestStart: null,
      longestEnd: null,
      longestDates: []
    };
  }

  let longestStreak = 0;
  let longestStart = null;
  let longestEnd = null;
  let longestDates = [];

  let runCount = 0;
  let runStart = null;
  let runDates = [];

  for (const day of days) {
    if (day.count > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      runDates.push(day.date);
      if (runCount > longestStreak) {
        longestStreak = runCount;
        longestStart = runStart;
        longestEnd = day.date;
        longestDates = [...runDates];
      }
    } else {
      runCount = 0;
      runStart = null;
      runDates = [];
    }
  }

  let currentStreak = 0;
  let currentStart = null;
  let currentEnd = null;

  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) {
    idx -= 1;
  }
  if (idx >= 0 && days[idx].count > 0) {
    currentEnd = days[idx].date;
    while (idx >= 0 && days[idx].count > 0) {
      currentStreak += 1;
      currentStart = days[idx].date;
      idx -= 1;
    }
  }

  return {
    totalContributions: days.reduce((sum, d) => sum + d.count, 0),
    currentStreak,
    currentStart,
    currentEnd,
    longestStreak,
    longestStart,
    longestEnd,
    longestDates
  };
}

async function main() {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  if (!token) {
    console.log('No GITHUB_TOKEN found; skipping GitHub fetch (sample data will be used).');
    process.exit(0);
  }

  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const username = config.username;

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: username }
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL API failed (${response.status}): ${body}`);
  }

  const json = await response.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const repos = user.repositories?.nodes || [];
  const stars = repos.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);

  const langBytes = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      langBytes.set(name, (langBytes.get(name) || 0) + (edge.size || 0));
    }
  }

  const languages = allocatePercentages(
    [...langBytes.entries()].map(([name, bytes]) => ({ name, bytes })),
    5
  );

  const cc = user.contributionsCollection;
  const weeks = (cc.contributionCalendar?.weeks || []).map((week) =>
    (week.contributionDays || []).map((d) => ({
      date: d.date,
      count: d.contributionCount,
      weekday: d.weekday
    }))
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const flatDays = weeks.flat().filter((d) => d.date <= todayIso);
  const streaks = computeStreaks(flatDays);
  streaks.totalContributions = cc.contributionCalendar?.totalContributions ?? streaks.totalContributions;

  const payload = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits: (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0),
      prs: cc.totalPullRequestContributions || 0,
      issues: cc.totalIssueContributions || 0,
      stars,
      repos: user.repositories?.totalCount || 0,
      followers: user.followers?.totalCount || 0
    },
    languages,
    calendar: weeks,
    streaks
  };

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for ${username} to ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
