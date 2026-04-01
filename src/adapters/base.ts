export interface SourceItem {
  title: string;
  url: string;
  summary?: string;
  publishedAt?: Date;
  source: string; // "{type}:{config.id}"
  tags: string[];
}

export interface SourceConfig {
  id: string;
  type: string;
  url?: string;
  tags?: string[];
  options?: Record<string, unknown>;
  enabled?: boolean;
}

export interface SourceAdapter {
  readonly type: string;
  fetch(config: SourceConfig): Promise<SourceItem[]>;
}
