import type { SourceAdapter, SourceConfig, SourceItem } from "./base.ts";
import { RSSAdapter } from "./rss.ts";
import { HNAdapter } from "./hn.ts";
import { GitHubAdapter } from "./github.ts";

class AdapterRegistry {
  private adapters = new Map<string, SourceAdapter>();

  register(adapter: SourceAdapter): this {
    this.adapters.set(adapter.type, adapter);
    return this;
  }

  get(type: string): SourceAdapter {
    const adapter = this.adapters.get(type);
    if (!adapter) throw new Error(`Unknown adapter type: "${type}". Registered: ${[...this.adapters.keys()].join(", ")}`);
    return adapter;
  }

  async fetchAll(configs: SourceConfig[]): Promise<SourceItem[]> {
    const enabled = configs.filter((c) => c.enabled !== false);

    const results = await Promise.allSettled(
      enabled.map((cfg) => this.get(cfg.type).fetch(cfg))
    );

    const items: SourceItem[] = [];
    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      if (result.status === "fulfilled") {
        items.push(...result.value);
      } else {
        console.error(`[${enabled[i].id}] ❌ ${result.reason}`);
      }
    }

    return deduplicate(items);
  }
}

function deduplicate(items: SourceItem[]): SourceItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = normalizeUrl(item.url);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    u.searchParams.delete("utm_source");
    u.searchParams.delete("utm_medium");
    u.searchParams.delete("utm_campaign");
    return u.toString().replace(/\/$/, "");
  } catch {
    return url;
  }
}

// 기본 레지스트리 (새 어댑터 추가 = 한 줄)
export const registry = new AdapterRegistry()
  .register(new RSSAdapter())
  .register(new HNAdapter())
  .register(new GitHubAdapter());
