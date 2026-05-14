import path from 'node:path';

import type { InjectionRequest, Rule, ScoredRule } from './types.js';

const EXTENSION_TAGS: Record<string, string[]> = {
  '.ts': ['typescript', 'node', 'javascript'],
  '.tsx': ['typescript', 'react', 'frontend'],
  '.js': ['javascript', 'node'],
  '.jsx': ['javascript', 'react', 'frontend'],
  '.py': ['python'],
  '.go': ['go'],
  '.rs': ['rust'],
  '.java': ['java'],
  '.kt': ['kotlin'],
  '.swift': ['swift', 'ios'],
  '.md': ['documentation', 'markdown'],
  '.yml': ['config', 'ci'],
  '.yaml': ['config', 'ci'],
  '.json': ['config'],
};

export interface MatchDiagnostics {
  explicitTags: string[];
  inferredTags: string[];
  scored: ScoredRule[];
}

export function rankRules(rules: Rule[], request: InjectionRequest): MatchDiagnostics {
  const explicitTags = normalizeTags(request.tags ?? []);
  const inferredTags = inferTags(request.intent ?? '', request.activeFiles ?? []);
  const intentTokens = tokenize(request.intent ?? '');

  const scored = rules
    .map((rule) => scoreRule(rule, explicitTags, inferredTags, intentTokens))
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return b.rule.priority - a.rule.priority;
    });

  return { explicitTags, inferredTags, scored };
}

function scoreRule(rule: Rule, explicitTags: string[], inferredTags: string[], intentTokens: string[]): ScoredRule {
  const reasons: string[] = [];
  let score = Math.max(0, rule.priority);

  const ruleTagSet = new Set(rule.tags);
  const ruleIntentSet = new Set(rule.intents);

  for (const tag of explicitTags) {
    if (ruleTagSet.has(tag) || ruleIntentSet.has(tag)) {
      score += 5;
      reasons.push(`explicit tag match: ${tag}`);
    }
  }

  for (const tag of inferredTags) {
    if (ruleTagSet.has(tag) || ruleIntentSet.has(tag)) {
      score += 3;
      reasons.push(`inferred tag match: ${tag}`);
    }
  }

  if (intentTokens.length > 0) {
    const corpus = `${rule.title} ${rule.tags.join(' ')} ${rule.intents.join(' ')}`.toLowerCase();
    const tokenHits = intentTokens.filter((token) => corpus.includes(token));
    if (tokenHits.length > 0) {
      score += Math.min(4, tokenHits.length);
      reasons.push(`intent token overlap: ${tokenHits.join(', ')}`);
    }
  }

  return { rule, score, reasons };
}

function inferTags(intent: string, activeFiles: string[]): string[] {
  const inferred = new Set<string>();

  for (const filePath of activeFiles) {
    const extension = path.extname(filePath).toLowerCase();
    const tags = EXTENSION_TAGS[extension] ?? [];
    for (const tag of tags) {
      inferred.add(tag);
    }
  }

  for (const token of tokenize(intent)) {
    inferred.add(token);
  }

  return Array.from(inferred);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_-]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3)
    .slice(0, 40);
}

function normalizeTags(tags: string[]): string[] {
  return tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean);
}
