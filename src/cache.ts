import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, unlinkSync } from "fs";
import { join } from "path";
import type { SourceItem } from "./adapters/base.ts";

interface CacheEntry {
  items: SourceItem[];
  cachedAt: number;
  ttlMs: number;
}

const CACHE_DIR = join(process.cwd(), ".krab-cache");

function ensureCacheDir(): void {
  if (!existsSync(CACHE_DIR)) {
    mkdirSync(CACHE_DIR, { recursive: true });
  }
}

function cacheFilePath(sourceId: string): string {
  const safe = sourceId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return join(CACHE_DIR, `${safe}.json`);
}

export class FeedCache {
  private defaultTtlMs: number;

  constructor(defaultTtlMinutes = 30) {
    this.defaultTtlMs = defaultTtlMinutes * 60 * 1000;
  }

  get(sourceId: string, ttlMs?: number): SourceItem[] | null {
    const filePath = cacheFilePath(sourceId);
    if (!existsSync(filePath)) return null;

    try {
      const raw = readFileSync(filePath, "utf-8");
      const entry = JSON.parse(raw) as CacheEntry;
      const effectiveTtl = ttlMs ?? entry.ttlMs ?? this.defaultTtlMs;
      const age = Date.now() - entry.cachedAt;

      if (age > effectiveTtl) return null;

      // JSON.parse loses Date objects — must reconstruct from serialized strings
      return entry.items.map((item) => ({
        ...item,
        publishedAt: item.publishedAt ? new Date(item.publishedAt) : undefined,
      }));
    } catch {
      return null;
    }
  }

  set(sourceId: string, items: SourceItem[], ttlMs?: number): void {
    ensureCacheDir();
    const entry: CacheEntry = {
      items,
      cachedAt: Date.now(),
      ttlMs: ttlMs ?? this.defaultTtlMs,
    };
    writeFileSync(cacheFilePath(sourceId), JSON.stringify(entry, null, 2), "utf-8");
  }

  clear(): void {
    if (!existsSync(CACHE_DIR)) return;
    for (const file of readdirSync(CACHE_DIR)) {
      if (file.endsWith(".json")) {
        try {
          unlinkSync(join(CACHE_DIR, file));
        } catch {
          /* best-effort cleanup */
        }
      }
    }
  }
}
