import { describe, expect, it } from "vitest";
import { withoutConditionedHooks } from "../../../../../src/contexts/translate/domain/rules/hook-scripts.js";
import { PluginDistribution } from "../../../../../src/shared/domain/plugin/plugin-distribution.js";
import { parsePluginName } from "../../../../../src/shared/domain/plugin/plugin-name.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";

const PLAIN = { type: "command", command: "node plain.cjs" };
const GATED = { type: "command", command: "node gated.cjs", if: "Bash(*flow-state.cjs*)" };

function distribution(hooks: unknown): PluginDistribution {
  const file = { relativePath: "hooks/hooks.json", content: JSON.stringify(hooks) };
  return new PluginDistribution({
    manifest: { name: parsePluginName("alpha"), version: "1.0.0" },
    format: TOOL.claude,
    files: [file],
    components: { skills: [], commands: [], agents: [], rules: [], hooks: [file], mcp: [] },
  });
}

const hooksOf = (dist: PluginDistribution) => JSON.parse(dist.components.hooks[0]?.content ?? "");

describe("leaving out the hooks a host cannot filter by their condition", () => {
  it("drops each handler carrying a condition, then the groups and events it emptied", () => {
    const dist = distribution({
      hooks: {
        SessionStart: [{ hooks: [PLAIN] }],
        PreToolUse: [{ matcher: "Bash", hooks: [GATED] }],
        PostToolUse: [{ matcher: "Bash", hooks: [GATED, PLAIN] }],
      },
    });

    const kept = withoutConditionedHooks(dist);

    expect(hooksOf(kept)).toEqual({
      hooks: {
        SessionStart: [{ hooks: [PLAIN] }],
        PostToolUse: [{ matcher: "Bash", hooks: [PLAIN] }],
      },
    });
    expect(kept.files[0]?.content).toBe(kept.components.hooks[0]?.content);
  });

  it("returns the distribution itself when no handler carries a condition", () => {
    const dist = distribution({ hooks: { SessionStart: [{ hooks: [PLAIN] }] } });

    expect(withoutConditionedHooks(dist)).toBe(dist);
  });
});
