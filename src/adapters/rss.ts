import Parser from "rss-parser";
import type { SourceAdapter, SourceConfig, SourceItem } from "./base.ts";

const DEFAULT_MAX_AGE_DAYS = 7;

const parser = new Parser({
  timeout: 10_000,
  headers: { "User-Agent": "krab-feed/0.1" },
});

export class RSSAdapter implements SourceAdapter {
  readonly type = "rss";

  async fetch(config: SourceConfig): Promise<SourceItem[]> {
    if (!config.url) throw new Error(`[rss:${config.id}] url is required`);

    const maxAgeDays = (config.options?.maxAgeDays as number) ?? DEFAULT_MAX_AGE_DAYS;
    const cutoff = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000);

    let feed;
    try {
      feed = await parser.parseURL(config.url);
    } catch (err) {
      throw new Error(`[rss:${config.id}] fetch failed: ${err}`);
    }

    return (feed.items ?? [])
      .map((item) => ({
        title: item.title ?? "(no title)",
        url: item.link ?? item.guid ?? "",
        summary: item.contentSnippet ?? item.summary ?? undefined,
        publishedAt: item.pubDate ? new Date(item.pubDate) : undefined,
        source: `rss:${config.id}`,
        tags: config.tags ?? [],
      }))
      .filter((item) => {
        if (!item.publishedAt) return true;
        return item.publishedAt >= cutoff;
      });
  }
}
