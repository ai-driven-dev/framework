import type { PluginDistribution } from "../../../shared/domain/plugin/plugin-distribution.js";

export const PLUGIN_AGENT_INPUT_EXT = ".md";
export const PLUGIN_SKILL_ENTRY_FILE = "SKILL.md";

/** Subdirectory names a build warns about and skips. */
export const OUT_OF_SCOPE_PLUGIN_SECTIONS: readonly ["commands", "rules"] = ["commands", "rules"];

/** `undefined` when the plugin declares none; the plugin reader has already refused a file that does not parse. */
export function parsedMcpDeclaration(canon: PluginDistribution): unknown {
  const [file] = canon.components.mcp;
  if (file === undefined) return undefined;
  return JSON.parse(file.content);
}
