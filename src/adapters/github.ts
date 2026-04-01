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

export class GitHubAdapter implements SourceAdapter {
  readonly type = "github";

  async fetch(config: SourceConfig): Promise<SourceItem[]> {
    const language = config.options?.language as string | undefined;
    const topic = config.options?.topic as string | undefined;
    const limit = (config.options?.limit as number) ?? 15;
    const minStars = (config.options?.minStars as number) ?? 100;

    // 최근 7일 이내 생성된 래포 기준 트렌딩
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

    const res = await fetch(url.toString(), {
      headers,
      signal: AbortSignal.timeout(10_000),
    });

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
