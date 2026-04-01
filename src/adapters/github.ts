import type { SourceAdapter, SourceConfig, SourceItem } from "./base.ts";

interface GHRepo {
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  language: string | null;
  created_at: string;
  pushed_at: string;
}

interface GHSearchResponse {
  items: GHRepo[];
}

const MAX_RETRIES = 3;
const BASE_BACKOFF_MS = 1000;

async function fetchWithRateLimit(
  url: string,
  headers: Record<string, string>,
  configId: string,
): Promise<Response> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });

    const remaining = res.headers.get("x-ratelimit-remaining");
    if (remaining !== null && parseInt(remaining, 10) <= 5) {
      const resetAt = res.headers.get("x-ratelimit-reset");
      const resetTime = resetAt
        ? new Date(parseInt(resetAt, 10) * 1000).toLocaleTimeString()
        : "unknown";
      console.error(
        `[github:${configId}] ⚠️  Rate limit nearly exhausted (${remaining} remaining, resets at ${resetTime})`,
      );
    }

    if (res.status !== 429 || attempt === MAX_RETRIES) {
      return res;
    }

    const retryAfter = res.headers.get("retry-after");
    const waitMs = retryAfter
      ? parseInt(retryAfter, 10) * 1000
      : BASE_BACKOFF_MS * Math.pow(2, attempt);

    console.error(
      `[github:${configId}] Rate limited (429). Retry ${attempt + 1}/${MAX_RETRIES} after ${waitMs}ms`,
    );
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }

  throw new Error(`[github:${configId}] Rate limited after ${MAX_RETRIES} retries`);
}

export class GitHubAdapter implements SourceAdapter {
  readonly type = "github";

  async fetch(config: SourceConfig): Promise<SourceItem[]> {
    const language = config.options?.language as string | undefined;
    const topic = config.options?.topic as string | undefined;
    const limit = (config.options?.limit as number) ?? 15;
    const minStars = (config.options?.minStars as number) ?? 100;

    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    let q = `created:>${since} stars:>${minStars}`;
    if (language) q += ` language:${language}`;
    if (topic) q += ` topic:${topic}`;

    const url = new URL("https://api.github.com/search/repositories");
    url.searchParams.set("q", q);
    url.searchParams.set("sort", "stars");
    url.searchParams.set("order", "desc");
    url.searchParams.set("per_page", String(limit));

    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "krab-feed/0.1",
    };

    const token = process.env.GITHUB_TOKEN;
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetchWithRateLimit(url.toString(), headers, config.id);

    if (!res.ok) throw new Error(`[github:${config.id}] HTTP ${res.status}`);

    const data = (await res.json()) as GHSearchResponse;

    return data.items.map((repo) => ({
      title: repo.full_name,
      url: repo.html_url,
      summary: [
        repo.description ?? "",
        `⭐ ${repo.stargazers_count.toLocaleString()}`,
        repo.language ? `· ${repo.language}` : "",
      ]
        .filter(Boolean)
        .join(" "),
      publishedAt: new Date(repo.pushed_at),
      source: `github:${config.id}`,
      tags: [...(config.tags ?? []), ...(repo.language ? [repo.language.toLowerCase()] : [])],
    }));
  }
}
