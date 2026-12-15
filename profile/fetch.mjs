import fs from "node:fs/promises";

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log("GITHUB_TOKEN is not set; keeping existing or sample GitHub data.");
  process.exit(0);
}

const username = "yahiachokri928-hash";
const query = `
  query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      followers { totalCount }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
        totalCount
        nodes {
          stargazerCount
          languages(first: 20, orderBy: {field: SIZE, direction: DESC}) {
            edges { size node { name color } }
          }
        }
      }
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              weekday
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

const now = new Date();
const from = new Date(now);
from.setUTCFullYear(from.getUTCFullYear() - 1);

const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "profile-cards"
  },
  body: JSON.stringify({
    query,
    variables: { login: username, from: from.toISOString(), to: now.toISOString() }
  })
});

if (!response.ok) throw new Error(`GitHub GraphQL returned ${response.status}`);
const payload = await response.json();
if (payload.errors) throw new Error(payload.errors.map(error => error.message).join("; "));
const user = payload.data?.user;
if (!user) throw new Error("GitHub user not found");

const languageMap = new Map();
for (const repo of user.repositories.nodes) {
  for (const edge of repo.languages?.edges ?? []) {
    const name = edge.node.name;
    const item = languageMap.get(name) ?? { name, size: 0, color: edge.node.color };
    item.size += edge.size;
    languageMap.set(name, item);
  }
}

const calendar = user.contributionsCollection.contributionCalendar.weeks
  .flatMap(week => week.contributionDays);

let current = 0;
let longest = 0;
let longestStart = null;
let longestEnd = null;
let runStart = null;
let runEnd = null;
for (const day of calendar) {
  if (day.contributionCount > 0) {
    if (current === 0) runStart = day.date;
    runEnd = day.date;
    current += 1;
    if (current > longest) {
      longest = current;
      longestStart = runStart;
      longestEnd = runEnd;
    }
  } else {
    current = 0;
  }
}

let currentStreak = 0;
for (let index = calendar.length - 1; index >= 0; index -= 1) {
  if (calendar[index].contributionCount > 0) currentStreak += 1;
  else break;
}

const stars = user.repositories.nodes.reduce((sum, repo) => sum + repo.stargazerCount, 0);
const data = {
  fetchedAt: now.toISOString(),
  sample: false,
  stats: {
    commits: user.contributionsCollection.totalCommitContributions,
    pullRequests: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    stars,
    repositories: user.repositories.totalCount,
    followers: user.followers.totalCount
  },
  calendar,
  totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
  currentStreak,
  longestStreak: longest,
  longestStreakStart: longestStart,
  longestStreakEnd: longestEnd,
  languages: [...languageMap.values()].sort((a, b) => b.size - a.size).slice(0, 8)
};

await fs.mkdir("profile/data", { recursive: true });
await fs.writeFile("profile/data/github.json", JSON.stringify(data, null, 2));
