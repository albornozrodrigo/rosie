import fs from 'node:fs/promises';
import type { Dirent } from 'node:fs';
import path from 'node:path';

import chokidar, { type FSWatcher } from 'chokidar';
import matter from 'gray-matter';

import type { RosieConfig } from './config.js';
import type { Rule } from './types.js';

export class RuleStore {
  private readonly config: RosieConfig;
  private readonly rulesByPath = new Map<string, Rule>();
  private watcher: FSWatcher | null = null;

  constructor(config: RosieConfig) {
    this.config = config;
  }

  async initialize(): Promise<void> {
    await this.reloadAll();
    this.startWatcher();
  }

  async shutdown(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
    }
  }

  getAllRules(): Rule[] {
    return Array.from(this.rulesByPath.values());
  }

  async reloadAll(): Promise<void> {
    const found = new Set<string>();

    for (const globPattern of this.config.ruleGlobs) {
      const rootPrefix = extractRootPrefix(globPattern);
      const baseDir = path.resolve(this.config.workspaceRoot, rootPrefix);
      const markdownFiles = await walkMarkdownFiles(baseDir);
      for (const filePath of markdownFiles) {
        found.add(filePath);
        await this.loadRule(filePath);
      }
    }

    for (const existingPath of this.rulesByPath.keys()) {
      if (!found.has(existingPath)) {
        this.rulesByPath.delete(existingPath);
      }
    }
  }

  private startWatcher(): void {
    if (this.watcher) {
      return;
    }

    const watchTargets = this.config.ruleGlobs.map((globPattern) => path.resolve(this.config.workspaceRoot, extractRootPrefix(globPattern)));

    this.watcher = chokidar.watch(watchTargets, {
      ignored: ['**/node_modules/**', '**/.git/**'],
      ignoreInitial: true,
    });

    const onChange = async (filePath: string): Promise<void> => {
      if (!isMarkdown(filePath)) {
        return;
      }
      await this.loadRule(filePath);
    };

    this.watcher.on('add', (filePath: string) => {
      void onChange(filePath);
    });
    this.watcher.on('change', (filePath: string) => {
      void onChange(filePath);
    });
    this.watcher.on('unlink', (filePath: string) => {
      this.rulesByPath.delete(path.resolve(filePath));
    });
  }

  private async loadRule(filePath: string): Promise<void> {
    const resolvedPath = path.resolve(filePath);

    try {
      const raw = await fs.readFile(resolvedPath, 'utf-8');
      const parsed = matter(raw);

      const title =
        stringOrUndefined(parsed.data.title) ??
        firstHeading(parsed.content) ??
        path.basename(resolvedPath, '.md');

      const rule: Rule = {
        id: ruleIdFromPath(this.config.workspaceRoot, resolvedPath),
        path: path.relative(this.config.workspaceRoot, resolvedPath),
        title,
        tags: normalizeStringArray(parsed.data.tags),
        intents: normalizeStringArray(parsed.data.intents),
        priority: numberOrDefault(parsed.data.priority, 0),
        body: parsed.content.trim(),
        updatedAt: new Date().toISOString(),
      };

      this.rulesByPath.set(resolvedPath, rule);
    } catch {
      this.rulesByPath.delete(resolvedPath);
    }
  }
}

async function walkMarkdownFiles(startDir: string): Promise<string[]> {
  const results: string[] = [];

  let entries: Dirent[];
  try {
    entries = await fs.readdir(startDir, { withFileTypes: true, encoding: 'utf8' });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (entry.name === '.git' || entry.name === 'node_modules') {
      continue;
    }

    const fullPath = path.join(startDir, entry.name);
    if (entry.isDirectory()) {
      const nested = await walkMarkdownFiles(fullPath);
      results.push(...nested);
      continue;
    }

    if (entry.isFile() && isMarkdown(fullPath)) {
      results.push(fullPath);
    }
  }

  return results;
}

function isMarkdown(filePath: string): boolean {
  return filePath.toLowerCase().endsWith('.md');
}

function extractRootPrefix(globPattern: string): string {
  const wildcardIndex = ['*', '{', '[']
    .map((token) => globPattern.indexOf(token))
    .filter((index) => index >= 0)
    .reduce((smallest, index) => Math.min(smallest, index), Number.POSITIVE_INFINITY);
  const prefix = Number.isFinite(wildcardIndex) ? globPattern.slice(0, wildcardIndex) : globPattern;
  return prefix.replace(/\/$/, '') || '.';
}

function normalizeStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item).trim().toLowerCase())
      .filter(Boolean);
  }

  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
  }

  return [];
}

function numberOrDefault(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function stringOrUndefined(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function firstHeading(markdown: string): string | undefined {
  const lines = markdown.split('\n');
  for (const line of lines) {
    const match = line.match(/^#\s+(.+)$/);
    if (match) {
      return match[1].trim();
    }
  }
  return undefined;
}

function ruleIdFromPath(workspaceRoot: string, absolutePath: string): string {
  const rel = path.relative(workspaceRoot, absolutePath);
  return rel.replace(/\\/g, '/');
}
