import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

import { loadConfig } from './config.js';
import { rankRules } from './matcher.js';
import { buildInjectionPackage } from './packager.js';
import { RuleStore } from './rule-store.js';

const config = loadConfig();
const store = new RuleStore(config);

const server = new McpServer({
  name: 'rosie',
  version: '0.1.0',
});

server.registerTool(
  'rosie_inject_rules',
  {
    title: 'Inject ROSIE Rules',
    description:
      'Hybrid JIT context injection. Combines explicit tags + inferred intent from active files and intent text, then returns best matching markdown rules.',
    inputSchema: z.object({
      intent: z.string().optional().describe('Natural language intent for the current user task.'),
      tags: z.array(z.string()).optional().describe('Explicit tags requested by the client.'),
      activeFiles: z.array(z.string()).optional().describe('Files currently active/open in the client.'),
      maxRules: z.number().int().positive().max(50).optional().describe('Maximum number of rules to return.'),
      maxChars: z.number().int().positive().max(100_000).optional().describe('Maximum total characters for packaged context.'),
      includeDiagnostics: z.boolean().optional().describe('Include ranking diagnostics in response.'),
    }),
  },
  ({ intent, tags, activeFiles, maxRules, maxChars, includeDiagnostics }) => {
    const allRules = store.getAllRules();
    const diagnostics = rankRules(allRules, {
      intent,
      tags,
      activeFiles,
      maxRules,
      maxChars,
    });

    const packageResult = buildInjectionPackage(
      diagnostics.scored,
      maxRules ?? config.maxDefaultRules,
      maxChars ?? config.maxDefaultChars,
    );

    const structured = {
      request: {
        intent: intent ?? '',
        tags: tags ?? [],
        activeFiles: activeFiles ?? [],
      },
      summary: {
        discoveredRules: allRules.length,
        selectedRules: packageResult.usedRules.length,
        truncated: packageResult.truncated,
        totalChars: packageResult.totalChars,
      },
      usedRules: packageResult.usedRules.map((rule) => ({
        id: rule.id,
        title: rule.title,
        path: rule.path,
        tags: rule.tags,
      })),
      diagnostics: includeDiagnostics
        ? {
            explicitTags: diagnostics.explicitTags,
            inferredTags: diagnostics.inferredTags,
            topMatches: diagnostics.scored.slice(0, 10).map((item) => ({
              id: item.rule.id,
              title: item.rule.title,
              score: item.score,
              reasons: item.reasons,
            })),
          }
        : undefined,
    };

    return {
      content: [{ type: 'text', text: packageResult.rendered }],
      structuredContent: structured,
    };
  },
);

server.registerTool(
  'rosie_list_rules',
  {
    title: 'List ROSIE Rules',
    description: 'Lists currently indexed markdown rule files and their metadata.',
    inputSchema: z.object({
      tag: z.string().optional().describe('Optional tag filter.'),
    }),
  },
  ({ tag }) => {
    const needle = tag?.trim().toLowerCase();
    const rules = store
      .getAllRules()
      .filter((rule) => !needle || rule.tags.includes(needle) || rule.intents.includes(needle))
      .sort((a, b) => a.path.localeCompare(b.path));

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            rules.map((rule) => ({
              id: rule.id,
              path: rule.path,
              title: rule.title,
              tags: rule.tags,
              intents: rule.intents,
              priority: rule.priority,
            })),
            null,
            2,
          ),
        },
      ],
      structuredContent: {
        count: rules.length,
        rules,
      },
    };
  },
);

server.registerTool(
  'rosie_reload_rules',
  {
    title: 'Reload ROSIE Rules',
    description: 'Forces a full re-scan of configured markdown rule locations.',
    inputSchema: z.object({}),
  },
  async () => {
    await store.reloadAll();
    const count = store.getAllRules().length;
    return {
      content: [{ type: 'text', text: `Reload complete. Indexed rules: ${count}` }],
      structuredContent: { count },
    };
  },
);

async function main(): Promise<void> {
  await store.initialize();

  const transport = new StdioServerTransport();
  await server.connect(transport);

  const handleShutdown = (): void => {
    void store.shutdown().finally(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    handleShutdown();
  });

  process.on('SIGTERM', () => {
    handleShutdown();
  });

  console.error(
    `[ROSIE] server ready | workspace=${config.workspaceRoot} | rules=${store.getAllRules().length}`,
  );
}

main().catch(async (error) => {
  console.error('[ROSIE] fatal error', error);
  await store.shutdown();
  process.exit(1);
});
