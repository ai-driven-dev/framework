import { describe, expect, it } from "vitest";
import { refuseUnparsablePluginJson } from "../../../../src/shared/domain/plugin/plugin-json-files.js";

const absolute = (relativePath: string) => `/plugin/${relativePath}`;

describe("refusing a plugin's hooks or MCP file that does not parse", () => {
  it("leaves every other file unread", () => {
    const files = [
      { relativePath: "skills/a/SKILL.md", content: "{ not json" },
      { relativePath: "hooks/lib/host.cjs", content: "{ not json" },
      { relativePath: "hooks/hooks.json", content: "{}" },
    ];

    expect(() => refuseUnparsablePluginJson(files, absolute)).not.toThrow();
  });
});
