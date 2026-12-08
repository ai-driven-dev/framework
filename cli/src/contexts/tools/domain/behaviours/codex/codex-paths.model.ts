/** Deliberately distinct from their source-side equivalents even where the literals coincide. */

import type { GlobalPlugin } from "../../../contract/tool-vocabulary.js";

/** Relative path for the Codex-native plugin manifest inside each plugin output directory. */
export const OUTPUT_CODEX_MANIFEST_RELATIVE = ".codex-plugin/plugin.json";

/** The repo-scoped path `codex plugin marketplace add owner/repo` discovers. */
/** The legacy `.claude-plugin/marketplace.json` fallback is intentionally not emitted. */
export const OUTPUT_CODEX_MARKETPLACE_RELATIVE = ".agents/plugins/marketplace.json";

/** Subdirectory name inside each plugin output for staged Codex agent TOML files. */
export const OUTPUT_CODEX_AGENTS_DIR = "codex-agents";

/** Where Codex's project directory keeps the rules AGENTS.md lists, below it. */
export const CODEX_INSTRUCTIONS_DIR = "instructions/";

/** Codex loads agents only from `~/.codex/agents/`: machine scope copies each TOML there. */
export function codexGlobalFilePath(builtPath: string, plugin: GlobalPlugin): string | null {
  return stagedAgentPath(builtPath, plugin) ?? stagedRulePath(builtPath, plugin);
}

function stagedAgentPath(builtPath: string, plugin: GlobalPlugin): string | null {
  const staged = `plugins/${plugin.name}/${OUTPUT_CODEX_AGENTS_DIR}/`;
  if (!builtPath.startsWith(staged) || !builtPath.endsWith(".toml")) return null;
  const name = builtPath.slice(staged.length);
  return name.includes("/") ? null : `agents/${plugin.name}-${name}`;
}

function stagedRulePath(builtPath: string, plugin: GlobalPlugin): string | null {
  const staged = `plugins/${plugin.name}/.codex/${CODEX_INSTRUCTIONS_DIR}${plugin.name}-`;
  if (!builtPath.startsWith(staged) || !builtPath.endsWith(".md")) return null;
  const name = builtPath.slice(staged.length);
  return name.includes("/") ? null : `${CODEX_INSTRUCTIONS_DIR}${plugin.name}-${name}`;
}
