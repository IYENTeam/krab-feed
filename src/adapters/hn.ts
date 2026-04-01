import type { SourceAdapter, SourceConfig, SourceItem } from "./base.ts";

const HN_API = "https://hacker-news.firebaseio.com/v0";

type HNStoryType = "top" | "new" | "best" | "ask" | "show";

interface HNItem {
  id: number;
  title: string;
  url?: string;
  text?: string;
  score: number;
  by: string;
  time: number;
  descendants?: number;
}

async function fetchJSON<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.json() as Promise<T>;
}

export class HNAdapter implements SourceAdapter {
  readonly type = "hn";

  async fetch(config: SourceConfig): Promise<SourceItem[]> {
    const storyType: HNStoryType =
      (config.options?.storyType as HNStoryType) ?? "top";
    const limit = (config.options?.limit as number) ?? 20;
    const minScore = (config.options?.minScore as number) ?? 50;

    const ids = await fetchJSON<number[]>(`${HN_API}/${storyType}stories.json`);
    const topIds = ids.slice(0, Math.min(limit * 3, 100)); // 필터 여유분 확보

    const stories = await Promise.allSettled(
      topIds.map((id) => fetchJSON<HNItem>(`${HN_API}/item/${id}.json`))
    );

    return stories
      .filter(
        (r): r is PromiseFulfilledResult<HNItem> => r.status === "fulfilled"
      )
      .map((r) => r.value)
      .filter((s) => s.title && s.score >= minScore)
      .slice(0, limit)
      .map((story) => ({
        title: story.title,
        url: story.url ?? `https://news.ycombinator.com/item?id=${story.id}`,
        summary: story.text
          ? story.text.replace(/<[^>]+>/g, "").slice(0, 200)
          : `score: ${story.score} | comments: ${story.descendants ?? 0}`,
        publishedAt: new Date(story.time * 1000),
        source: `hn:${config.id}`,
        tags: config.tags ?? [],
      }));
  }
}
