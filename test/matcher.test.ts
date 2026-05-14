import { describe, expect, it } from 'vitest';

import { rankRules } from '../src/matcher.js';
import { buildInjectionPackage } from '../src/packager.js';
import type { Rule } from '../src/types.js';

const rules: Rule[] = [
  {
    id: 'rules/mcp.md',
    path: 'rules/mcp.md',
    title: 'MCP Rule',
    tags: ['mcp', 'typescript'],
    intents: ['integration'],
    priority: 2,
    body: 'Prefer explicit schemas for tool inputs.',
    updatedAt: '2026-05-14T00:00:00.000Z',
  },
  {
    id: 'rules/git.md',
    path: 'rules/git.md',
    title: 'Git Rule',
    tags: ['git', 'commit'],
    intents: ['release'],
    priority: 1,
    body: 'Use Conventional Commits.',
    updatedAt: '2026-05-14T00:00:00.000Z',
  },
];

describe('rankRules', () => {
  it('prioritizes explicit tags and inferred file context', () => {
    const result = rankRules(rules, {
      intent: 'Implement a new MCP tool in TypeScript',
      tags: ['mcp'],
      activeFiles: ['src/index.ts'],
    });

    expect(result.explicitTags).toContain('mcp');
    expect(result.inferredTags).toContain('typescript');
    expect(result.scored[0]?.rule.id).toBe('rules/mcp.md');
    expect(result.scored[0]?.score).toBeGreaterThan(result.scored[1]?.score ?? 0);
  });
});

describe('buildInjectionPackage', () => {
  it('respects maxRules and returns rendered context', () => {
    const ranked = rankRules(rules, {
      intent: 'Prepare commit message',
      tags: ['commit'],
      activeFiles: ['package.json'],
    });

    const pkg = buildInjectionPackage(ranked.scored, 1, 5000);

    expect(pkg.usedRules).toHaveLength(1);
    expect(pkg.rendered).toContain('### ROSIE JIT CONTEXT');
    expect(pkg.rendered).toContain('Git Rule');
  });
});