import { NextResponse } from 'next/server';

export const revalidate = 3600; // cache 1 hour

interface GitHubUser {
  public_repos: number;
  followers: number;
  following: number;
}

interface GitHubRepo {
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  fork: boolean;
}

interface ContributionDay {
  date: string;
  contributionCount: number;
  /** 0 = none … 4 = most, same buckets GitHub uses */
  level: number;
}

interface Contributions {
  totalContributions: number;
  /** graphql: token of the account owner (includes private); public: github.com profile page */
  source: 'graphql' | 'public';
  breakdown: {
    totalCommits: number;
    totalPRs: number;
    totalIssues: number;
    totalRepos: number;
    totalReviews: number;
  } | null;
  weeks: { contributionDays: ContributionDay[] }[];
}

const LEVELS: Record<string, number> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

async function fetchAllRepos(baseUrl: string, headers: HeadersInit): Promise<GitHubRepo[]> {
  const all: GitHubRepo[] = [];
  let page = 1;
  while (true) {
    const res = await fetch(`${baseUrl}&page=${page}&per_page=100`, {
      headers,
      next: { revalidate: 3600 },
    });
    if (!res.ok) break;
    const batch: GitHubRepo[] = await res.json();
    if (batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 100) break;
    page++;
  }
  return all;
}

async function fetchContributions(username: string, token: string): Promise<Contributions | null> {
  const now = new Date();
  const from = new Date(now);
  from.setFullYear(from.getFullYear() - 1);
  const fromISO = from.toISOString();
  const toISO = now.toISOString();

  const query = `
    query($username: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $username) {
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          totalRepositoryContributions
          totalPullRequestReviewContributions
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
      }
    }
  `;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables: { username, from: fromISO, to: toISO } }),
    next: { revalidate: 3600 },
  });

  if (!res.ok) return null;

  const json = await res.json();
  const collection = json?.data?.user?.contributionsCollection;
  if (!collection) return null;

  type RawDay = { date: string; contributionCount: number; contributionLevel: string };
  return {
    totalContributions: collection.contributionCalendar.totalContributions + (collection.restrictedContributionsCount ?? 0),
    source: 'graphql',
    breakdown: {
      totalCommits: collection.totalCommitContributions,
      totalPRs: collection.totalPullRequestContributions,
      totalIssues: collection.totalIssueContributions,
      totalRepos: collection.totalRepositoryContributions,
      totalReviews: collection.totalPullRequestReviewContributions,
    },
    weeks: collection.contributionCalendar.weeks.map((w: { contributionDays: RawDay[] }) => ({
      contributionDays: w.contributionDays.map((d) => ({
        date: d.date,
        contributionCount: d.contributionCount,
        level: LEVELS[d.contributionLevel] ?? 0,
      })),
    })),
  };
}

/**
 * Without a token: read the calendar from the public profile page.
 * Private contributions are included only when "Include private contributions
 * on my profile" is turned on in the GitHub profile settings.
 */
async function fetchPublicContributions(username: string): Promise<Contributions | null> {
  const res = await fetch(`https://github.com/users/${username}/contributions`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (portfolio contribution graph)' },
    next: { revalidate: 3600 },
  });
  if (!res.ok) return null;
  const html = await res.text();

  // tooltip text per cell id: "7 contributions on February 23rd." / "No contributions on …"
  const counts = new Map<string, number>();
  for (const m of html.matchAll(/<tool-tip[^>]*\sfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const n = m[2].match(/^(\d[\d,]*)\s+contribution/);
    counts.set(m[1], n ? Number(n[1].replace(/,/g, '')) : 0);
  }

  // cells: <td … data-date="2026-01-04" id="contribution-day-component-{row}-{col}" data-level="2" …>
  const weeks: ContributionDay[][] = [];
  for (const m of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const tag = m[0];
    const date = tag.match(/data-date="([^"]+)"/)?.[1];
    const id = tag.match(/\bid="([^"]+)"/)?.[1];
    const level = Number(tag.match(/data-level="(\d)"/)?.[1] ?? 0);
    const col = Number(id?.match(/-(\d+)$/)?.[1]);
    if (!date || !id || Number.isNaN(col)) continue;
    (weeks[col] ??= []).push({ date, contributionCount: counts.get(id) ?? 0, level });
  }
  if (!weeks.length) return null;

  const text = html.replace(/<[^>]+>/g, ' ');
  const total = text.match(/(\d[\d,]*)\s+contributions?\s+in the last year/);
  const days = weeks.flat();

  return {
    totalContributions: total
      ? Number(total[1].replace(/,/g, ''))
      : days.reduce((sum, d) => sum + d.contributionCount, 0),
    source: 'public',
    breakdown: null,
    weeks: weeks.filter(Boolean).map((w) => ({
      contributionDays: w.sort((a, b) => a.date.localeCompare(b.date)),
    })),
  };
}

export async function GET() {
  const username = 'wasu101';
  const token = process.env.GITHUB_TOKEN ?? '';
  const hasToken = !!token;

  const restHeaders: HeadersInit = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(hasToken ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const userUrl = hasToken
      ? `https://api.github.com/user`
      : `https://api.github.com/users/${username}`;

    const reposBaseUrl = hasToken
      ? `https://api.github.com/user/repos?sort=updated&visibility=all&affiliation=owner`
      : `https://api.github.com/users/${username}/repos?sort=updated`;

    const [userRes, repos, contributions] = await Promise.all([
      fetch(userUrl, { headers: restHeaders, next: { revalidate: 3600 } }),
      fetchAllRepos(reposBaseUrl, restHeaders),
      (hasToken ? fetchContributions(username, token).catch(() => null) : Promise.resolve(null)).then(
        (c) => c ?? fetchPublicContributions(username).catch(() => null),
      ),
    ]);

    if (!userRes.ok) throw new Error('GitHub API error');

    const user: GitHubUser = await userRes.json();
    const ownRepos = repos.filter((r) => !r.fork);
    const totalStars = repos.reduce((sum, r) => sum + r.stargazers_count, 0);
    const totalForks = repos.reduce((sum, r) => sum + r.forks_count, 0);

    const langCount: Record<string, number> = {};
    for (const repo of ownRepos) {
      if (repo.language) {
        langCount[repo.language] = (langCount[repo.language] ?? 0) + 1;
      }
    }

    const topLanguages = Object.entries(langCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name, count }));

    return NextResponse.json({
      repos: hasToken ? repos.length : user.public_repos,
      followers: user.followers,
      following: user.following,
      stars: totalStars,
      forks: totalForks,
      topLanguages,
      // own repos that have a primary language: the denominator for share-of-total percentages
      languageTotal: Object.values(langCount).reduce((a, b) => a + b, 0),
      contributions,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch GitHub stats' }, { status: 503 });
  }
}

