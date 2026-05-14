import path from 'node:path';

const DEFAULT_RULE_GLOBS = ['.rosie/rules/**/*.md', 'rules/**/*.md', '.carl/**/*.md'];

export interface RosieConfig {
  workspaceRoot: string;
  ruleGlobs: string[];
  maxDefaultRules: number;
  maxDefaultChars: number;
}

export function loadConfig(): RosieConfig {
  const workspaceRoot = path.resolve(process.env.ROSIE_WORKSPACE_ROOT ?? process.cwd());
  const ruleGlobsRaw = process.env.ROSIE_RULE_GLOBS?.trim();

  return {
    workspaceRoot,
    ruleGlobs: ruleGlobsRaw
      ? ruleGlobsRaw
          .split(',')
          .map((glob: string) => glob.trim())
          .filter(Boolean)
      : DEFAULT_RULE_GLOBS,
    maxDefaultRules: numberFromEnv('ROSIE_MAX_DEFAULT_RULES', 8),
    maxDefaultChars: numberFromEnv('ROSIE_MAX_DEFAULT_CHARS', 8000),
  };
}

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}
