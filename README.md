# ROSIE

**Rules Orchestration & Semantic Injection Engine**

ROSIE is a model-agnostic MCP server for JIT context injection.

It monitors markdown rule files in your workspace, ranks them using a hybrid strategy (explicit tags + inferred intent), and returns a compact packaged context block for the requesting MCP client.

## Features

- Model-agnostic MCP server (stdio transport)
- Hybrid intent matching:
  - explicit tags from client
  - inferred tags from active files and natural-language intent
- File watcher for markdown rules (auto-refresh on change)
- Bounded packaging (`maxRules`, `maxChars`) to avoid context bloat
- Structured metadata response for clients that need explainability

## Rule Format

Store rules in markdown files (default locations):

- `.rosie/rules/**/*.md`
- `rules/**/*.md`
- `.carl/**/*.md`

Each rule file should include frontmatter:

```md
---
title: TypeScript Safety Defaults
tags: [typescript, node, quality]
intents: [refactor, implementation, bugfix]
priority: 4
---

Rule body here...
```

Fields:

- `title`: optional display title
- `tags`: optional list of tags used for matching
- `intents`: optional list of intent aliases
- `priority`: optional numeric priority (higher = stronger default ranking)

## MCP Tools

### `rosie_inject_rules`

Returns a packaged JIT context block.

Input:

- `intent?: string`
- `tags?: string[]`
- `activeFiles?: string[]`
- `maxRules?: number`
- `maxChars?: number`
- `includeDiagnostics?: boolean`

Output:

- `content[0].text`: rendered markdown package for direct context injection
- `structuredContent`: metadata, selected rules, and optional diagnostics

### `rosie_list_rules`

Lists indexed rules and metadata.

Input:

- `tag?: string`

### `rosie_reload_rules`

Forces full re-scan of rule directories.

## Setup

```bash
pnpm install
pnpm build
```

Run:

```bash
pnpm start
```

Dev mode:

```bash
pnpm dev
```

Checks:

```bash
pnpm typecheck
pnpm lint
pnpm test
```

## Environment Variables

- `ROSIE_WORKSPACE_ROOT` (default: current working directory)
- `ROSIE_RULE_GLOBS` (comma-separated globs)
- `ROSIE_MAX_DEFAULT_RULES` (default: `8`)
- `ROSIE_MAX_DEFAULT_CHARS` (default: `8000`)

## Example MCP Client Usage

Call `rosie_inject_rules` with hybrid intent:

```json
{
  "intent": "I need to implement a new MCP tool in TypeScript and prepare commit message",
  "tags": ["mcp", "commit"],
  "activeFiles": ["src/index.ts", "package.json"],
  "maxRules": 6,
  "includeDiagnostics": true
}
```

ROSIE returns a compact rule package ranked for that task.
