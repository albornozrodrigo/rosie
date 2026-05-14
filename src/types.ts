export interface Rule {
  id: string;
  path: string;
  title: string;
  tags: string[];
  intents: string[];
  priority: number;
  body: string;
  updatedAt: string;
}

export interface InjectionRequest {
  intent?: string;
  tags?: string[];
  activeFiles?: string[];
  maxRules?: number;
  maxChars?: number;
}

export interface ScoredRule {
  rule: Rule;
  score: number;
  reasons: string[];
}
