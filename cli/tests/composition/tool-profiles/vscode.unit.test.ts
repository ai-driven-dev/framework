import { describe, expect, it } from "vitest";
import { vscode } from "../../../src/composition/tool-profiles/vscode.js";

describe("vscode profile", () => {
  const declared = vscode.section("config");
  const settings = Array.isArray(declared) ? declared : [declared];

  it.each([
    [".vscode/extensions.json", "user-prime"],
    [".vscode/keybindings.json", "user-prime"],
    [".vscode/settings.json", "user-prime"],
  ])("writes %s and merges it as %s", (path, strategy) => {
    expect(settings.find((s) => s.outputPath() === path)?.fileOf("{}")).toMatchObject({
      relativePath: path,
      mergeStrategy: strategy,
    });
  });
});
