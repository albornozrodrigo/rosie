import type { Rule, ScoredRule } from './types.js';

export interface InjectionPackage {
  rendered: string;
  usedRules: Rule[];
  truncated: boolean;
  totalChars: number;
}

export function buildInjectionPackage(scored: ScoredRule[], maxRules: number, maxChars: number): InjectionPackage {
  const selected = scored.slice(0, Math.max(1, maxRules));

  const blocks: string[] = [];
  const usedRules: Rule[] = [];

  let totalChars = 0;
  let truncated = false;

  for (const item of selected) {
    const block = renderRuleBlock(item);
    if (totalChars + block.length > maxChars) {
      truncated = true;
      break;
    }

    blocks.push(block);
    usedRules.push(item.rule);
    totalChars += block.length;
  }

  const rendered = [
    '### ROSIE JIT CONTEXT',
    'Inject the following rules for this request only:',
    '',
    ...blocks,
  ].join('\n');

  return {
    rendered,
    usedRules,
    truncated,
    totalChars,
  };
}

function renderRuleBlock(item: ScoredRule): string {
  const { rule, score, reasons } = item;
  const reasonText = reasons.length > 0 ? reasons.join('; ') : 'fallback by priority';

  return [
    `## Rule: ${rule.title}`,
    `- id: ${rule.id}`,
    `- path: ${rule.path}`,
    `- tags: ${rule.tags.join(', ') || 'none'}`,
    `- score: ${score}`,
    `- why: ${reasonText}`,
    '',
    rule.body,
    '',
  ].join('\n');
}
