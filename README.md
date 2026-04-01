# krab-feed

Content source adapters for threads publishing pipeline.

## 설치

```bash
bun install
cp sources.example.json sources.json
```

## 실행

```bash
bun run fetch           # 터미널 출력
bun run fetch --json    # JSON 출력 (파이프라인 연동)
```

## 소스 설정 (`sources.json`)

```json
[
  {
    "id": "hn-top",
    "type": "hn",
    "tags": ["tech"],
    "options": { "storyType": "top", "limit": 15, "minScore": 100 }
  },
  {
    "id": "arxiv-ai",
    "type": "rss",
    "url": "https://arxiv.org/rss/cs.AI",
    "tags": ["ai", "research"]
  },
  {
    "id": "github-ai",
    "type": "github",
    "tags": ["ai"],
    "options": { "topic": "llm", "minStars": 200 }
  }
]
```

소스 추가 = `sources.json`에 row 하나. 코드 변경 없음.

## 어댑터 타입

| type | 설명 | 필수 옵션 |
|------|------|----------|
| `rss` | 범용 RSS/Atom | `url` |
| `hn` | Hacker News | `options.storyType` (top/new/best/ask/show) |
| `github` | GitHub 트렌딩 | `options.topic` 또는 `options.language` |

## 새 어댑터 추가

```typescript
// src/adapters/my-source.ts
export class MySourceAdapter implements SourceAdapter {
  readonly type = "my-source";
  async fetch(config: SourceConfig): Promise<SourceItem[]> { ... }
}

// src/adapters/registry.ts
.register(new MySourceAdapter())  // 한 줄 추가
```

## 환경변수

| 변수 | 설명 | 기본값 |
|------|------|--------|
| `GITHUB_TOKEN` | GitHub API 인증 (rate limit 증가) | 없음 |
| `KRAB_SOURCES` | sources.json 경로 | `./sources.json` |
