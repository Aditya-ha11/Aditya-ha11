import fs from 'node:fs/promises';
import path from 'node:path';

const CONFIG_PATH = path.resolve('profile/config.json');
const DATA_DIR = path.resolve('profile/data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const QUERY = `
query($login: String!) {
  user(login: $login) {
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: {field: STARGAZERS, direction: DESC}) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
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
  }
}
`;

function computeStreaks(days) {
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let run = 0;
  let runStart = null;

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (run === 0) runStart = d.date;
      run++;
      if (run > longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = d.date;
      }
    } else {
      run = 0;
      runStart = null;
    }
  }

  // Current streak (allow today to be 0 if yesterday had activity)
  let current = 0;
  let currentStart = null;
  let currentEnd = null;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx--;
  }
  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (current === 0) currentEnd = days[idx].date;
    currentStart = days[idx].date;
    current++;
    idx--;
  }

  return {
    current: { length: current, start: currentStart, end: currentEnd },
    longest: { length: longest, start: longestStart, end: longestEnd }
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('No GITHUB_TOKEN set. Skipping GitHub API fetch (render.mjs will use sample data).');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const username = config.username;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-builder'
    },
    body: JSON.stringify({ query: QUERY, variables: { login: username } })
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL error: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  if (json.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const cc = user.contributionsCollection;
  const calendar = cc.contributionCalendar;
  const allDays = calendar.weeks.flatMap((w) => w.contributionDays);
  const streaks = computeStreaks(allDays);

  let totalStars = 0;
  const langMap = new Map();
  for (const repo of user.repositories.nodes) {
    totalStars += repo.stargazerCount;
    for (const edge of repo.languages.edges) {
      const name = edge.node.name;
      const prev = langMap.get(name) || { name, color: edge.node.color || '#E1141A', size: 0 };
      prev.size += edge.size;
      langMap.set(name, prev);
    }
  }

  const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

  const output = {
    fetchedAt: new Date().toISOString(),
    username,
    stats: {
      commits: cc.totalCommitContributions + (cc.restrictedContributionsCount || 0),
      prs: cc.totalPullRequestContributions,
      issues: cc.totalIssueContributions,
      stars: totalStars,
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount
    },
    languages,
    calendar: {
      totalContributions: calendar.totalContributions,
      weeks: calendar.weeks
    },
    streaks
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for @${username} to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
