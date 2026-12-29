import { describe, expect, it } from "vitest";
import { REGISTERED_PROFILES } from "../../../../../src/composition/tool-profiles/index.js";

// biome-ignore lint/suspicious/noTemplateCurlyInString: Claude's own plugin-root placeholder
const ROOT = "${CLAUDE_PLUGIN_ROOT}";
const SHIPPED = JSON.stringify({
  hooks: {
    SessionStart: [
      { hooks: [{ type: "command", command: `node ${ROOT}/hooks/a.cjs`, timeout: 5 }] },
    ],
  },
});

/** A key the person wrote, put beside whatever the format keeps of its own. */
function withTheirKey(content: string): string {
  return JSON.stringify({ ...JSON.parse(content), mine: "kept" });
}

describe("a hooks file a tool delivers into the project", () => {
  for (const profile of REGISTERED_PROFILES) {
    if (profile.kind !== "ai") continue;
    for (const [role, location] of [
      ["delivered", profile.projectHooksDelivery()],
      ["released", profile.releasedProjectHooks()],
    ] as const) {
      if (location === null) continue;
      it(`is not empty for ${location.toolName}'s ${role} format once aidd's hooks leave a key of the person's`, () => {
        const { format } = location;
        const merged = format.merge(null, SHIPPED, "p").content;

        const left = format.unmerge(withTheirKey(merged), "p");

        expect([
          format.contributedEntries(merged, "p").length > 0,
          format.isEmpty(left),
        ]).toStrictEqual([true, false]);
        expect(format.isEmpty(format.unmerge(merged, "p"))).toBe(true);
      });
    }
  }
});
