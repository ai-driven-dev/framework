import { describe, expect, it } from "vitest";
import { refuseUnparsablePluginJson } from "../../../../src/shared/domain/plugin/plugin-json-files.js";
import { JsonParseError } from "../../../../src/shared/domain/shared.error.js";

const absolute = (relativePath: string) => `/plugin/${relativePath}`;

describe("refusing a plugin's hooks or MCP file that does not parse", () => {
  it.each(["hooks/hooks.json", ".mcp.json"])("names %s by its absolute path", (relativePath) => {
    const files = [{ relativePath, content: "{ not json" }];

    expect(() => refuseUnparsablePluginJson(files, absolute)).toThrow(
      expect.objectContaining({
        path: absolute(relativePath),
        reason: expect.stringContaining("not valid JSON"),
      })
    );
    expect(() => refuseUnparsablePluginJson(files, absolute)).toThrow(JsonParseError);
  });

  it("leaves every other file unread", () => {
    const files = [
      { relativePath: "skills/a/SKILL.md", content: "{ not json" },
      { relativePath: "hooks/lib/host.cjs", content: "{ not json" },
      { relativePath: "hooks/hooks.json", content: "{}" },
    ];

    expect(() => refuseUnparsablePluginJson(files, absolute)).not.toThrow();
  });
});
