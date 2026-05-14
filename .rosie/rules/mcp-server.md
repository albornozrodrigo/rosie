---
title: MCP Server Implementation Notes
tags: [mcp, server, tools, typescript]
intents: [mcp, integration, tooling]
priority: 6
---

When creating MCP tools:

- Keep tool schemas explicit and narrow.
- Return both text content and structuredContent when helpful.
- Mark errors with `isError: true` for predictable client handling.
- Keep tool behavior deterministic and idempotent where possible.
