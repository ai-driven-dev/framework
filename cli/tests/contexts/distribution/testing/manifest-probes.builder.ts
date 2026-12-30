import type { NamedTools } from "../../../shared/testing/named-tools.builder.js";

/** The first that resolves wins; a bare root manifest comes after the nested ones. */
export function manifestProbes(tool: NamedTools<"claude" | "cursor" | "codex" | "copilot">) {
  return [
    { format: tool.claude, relativePath: ".claude-plugin/plugin.json" },
    { format: tool.cursor, relativePath: ".cursor-plugin/plugin.json" },
    { format: tool.codex, relativePath: ".codex-plugin/plugin.json" },
    { format: tool.copilot, relativePath: ".github/plugin/plugin.json" },
    { format: tool.copilot, relativePath: "plugin.json" },
  ] as const;
}
