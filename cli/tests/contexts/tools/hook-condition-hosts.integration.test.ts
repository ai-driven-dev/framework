import { describe, expect, it } from "vitest";
import { REGISTERED_PROFILES } from "../../../src/composition/tool-profiles/index.js";
import type { AiTool } from "../../../src/contexts/tools/domain/profile.js";
import { PluginDistribution } from "../../../src/shared/domain/plugin/plugin-distribution.js";
import { referencePlugin } from "./testing/reference-plugin.builder.js";
import { translatePluginIntoProject } from "./testing/translate-plugin.builder.js";

// Measured: Claude Code reads `if` before it spawns; the OpenCode and Kilo bridges test it in `permits`.
// Codex loads `if` and ignores it, Copilot and Cursor drop it, Kiro, Antigravity and Kimi have no such field.
const HONOURING = ["claude", "kilo", "opencode"];

const ROOT = "$" + "{CLAUDE_PLUGIN_ROOT}";
const HOOKS = JSON.stringify({
  hooks: {
    SessionStart: [
      { hooks: [{ type: "command", command: `node "${ROOT}/hooks/plain.cjs" start` }] },
    ],
    PreToolUse: [
      {
        matcher: "Bash",
        hooks: [
          { type: "command", command: `node "${ROOT}/hooks/gated.cjs" gate`, if: "Bash(*x*)" },
        ],
      },
    ],
  },
});

/** The reference plugin, its hooks file holding one conditioned handler. */
function conditioned(): PluginDistribution {
  const plugin = referencePlugin("alpha");
  const swap = <F extends { relativePath: string }>(file: F) =>
    file.relativePath === "hooks/hooks.json" ? { ...file, content: HOOKS } : file;
  return new PluginDistribution({
    manifest: plugin.manifest,
    format: plugin.format,
    files: plugin.files.map(swap),
    components: { ...plugin.components, hooks: plugin.components.hooks.map(swap) },
  });
}

/** Every file the tool's install writes for the plugin, as one text. */
const writtenFor = (tool: AiTool): string =>
  translatePluginIntoProject(conditioned(), tool)
    .files.map((file) => file.content)
    .join("\n");

const aiTools: AiTool[] = REGISTERED_PROFILES.flatMap((profile) =>
  profile.kind === "ai" ? [profile] : []
);

describe("a hook carrying a condition", () => {
  for (const tool of aiTools) {
    const honours = HONOURING.includes(tool.toolId);
    it(`${honours ? "ships" : "never ships"} to ${tool.toolId}`, () => {
      const kept = (["marketplace", "flat"] as const)
        .flatMap((mode) => tool.buildContract(mode) ?? [])
        .map((contract) => contract.keepsConditionedHooks === true);
      expect(new Set(kept)).toEqual(new Set([honours]));
      const written = writtenFor(tool);
      if (!honours) expect(written).not.toContain("gated.cjs");
    });
  }

  it("still reaches a host that honours it", () => {
    const claude = aiTools.find((tool) => tool.toolId === "claude");
    if (claude === undefined) throw new Error("claude is not registered");
    const written = writtenFor(claude);
    expect(written).toContain("gated.cjs");
  });
});
