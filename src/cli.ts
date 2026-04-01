#!/usr/bin/env bun
import { readFileSync, existsSync } from "fs";
import { registry } from "./adapters/registry.ts";
import type { SourceConfig, SourceItem } from "./adapters/base.ts";

const SOURCES_FILE = process.env.KRAB_SOURCES ?? "./sources.json";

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

  console.log(`\n🔍 krab-feed — 소스 ${enabled.length}개에서 수집 중...\n`);

  const items = await registry.fetchAll(sources);

  if (items.length === 0) {
    console.log("수집된 항목이 없습니다.");
    return;
  }

  // 최신순 정렬
  items.sort((a, b) => {
    const ta = a.publishedAt?.getTime() ?? 0;
    const tb = b.publishedAt?.getTime() ?? 0;
    return tb - ta;
  });

  console.log(`✅ 총 ${items.length}개 수집\n`);
  console.log("─".repeat(60));

  items.forEach((item, i) => {
    console.log(formatItem(item, i));
    console.log("─".repeat(60));
  });

  // JSON 출력 옵션 (파이프라인 연동용)
  if (process.argv.includes("--json")) {
    console.log("\n[JSON OUTPUT]");
    console.log(JSON.stringify(items, null, 2));
  }
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
