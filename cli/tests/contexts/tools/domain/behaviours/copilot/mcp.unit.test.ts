import { describe, expect, it } from "vitest";
import { copilot } from "../../../../../../src/composition/tool-profiles/copilot.js";

describe("copilot mcp", () => {
  it("maps mcp to .vscode/mcp.json", async () => {
    expect(await copilot.section("mcp").config?.resolveOutputPath(async () => false)).toBe(
      ".vscode/mcp.json"
    );
  });
});
