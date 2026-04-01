#!/usr/bin/env bun
import { readFileSync, existsSync } from "fs";
import { registry } from "./adapters/registry.ts";
import { FeedCache } from "./cache.ts";
import type { SourceConfig, SourceItem } from "./adapters/base.ts";

const SOURCES_FILE = process.env.KRAB_SOURCES ?? "./sources.json";

const args = process.argv.slice(2);
const jsonMode = args.includes("--json");
const noCache = args.includes("--no-cache");

function log(msg: string): void {
  if (jsonMode) {
    process.stderr.write(msg + "\n");
  } else {
    console.log(msg);
  }
}

function loadSources(): SourceConfig[] {
  const file = existsSync(SOURCES_FILE) ? SOURCES_FILE : "./sources.example.json";
  try {
    return JSON.parse(readFileSync(file, "utf-8")) as SourceConfig[];
  } catch (err) {
    console.error(`Failed to load sources from ${file}: ${err}`);
    process.exit(1);
  }
}

function formatItem(item: SourceItem, index: number): string {
  const date = item.publishedAt
    ? item.publishedAt.toISOString().slice(0, 10)
    : "unknown";
  const tags = item.tags.length ? ` [${item.tags.join(", ")}]` : "";
  const lines = [
    `${String(index + 1).padStart(2)}. [${item.source}]${tags}`,
    `    ${item.title}`,
    `    ${item.url}`,
  ];
  if (item.summary) lines.push(`    ${item.summary.slice(0, 120)}`);
  lines.push(`    📅 ${date}`);
  return lines.join("\n");
}

async function main() {
  const sources = loadSources();
  const enabled = sources.filter((s) => s.enabled !== false);
  const cache = new FeedCache();

  log(`\n🔍 krab-feed — 소스 ${enabled.length}개에서 수집 중...\n`);

  const items = await registry.fetchAll(sources, { cache: noCache ? undefined : cache });

  if (items.length === 0) {
    log("수집된 항목이 없습니다.");
    return;
  }

  items.sort((a, b) => {
    const ta = a.publishedAt?.getTime() ?? 0;
    const tb = b.publishedAt?.getTime() ?? 0;
    return tb - ta;
  });

  if (jsonMode) {
    console.log(JSON.stringify(items, null, 2));
  } else {
    log(`✅ 총 ${items.length}개 수집\n`);
    log("─".repeat(60));
    items.forEach((item, i) => {
      log(formatItem(item, i));
      log("─".repeat(60));
    });
  }
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
