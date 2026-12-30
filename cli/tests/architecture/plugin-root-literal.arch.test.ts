/** A second literal drifts from the one written in shared. */
import { describe, expect, it } from "vitest";
import { read, sourceFiles } from "./source-graph.js";

const OWNER = "src/shared/domain/materialization/plugin-root-path-rewrite.ts";

function codeLines(text: string): string[] {
  return text.split("\n").filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line));
}

describe("plugin root literal", () => {
  it("is spelled in one module only", () => {
    const spelling = sourceFiles().filter((file) =>
      codeLines(read(file)).some((line) => line.includes("CLAUDE_PLUGIN_ROOT"))
    );

    expect(spelling).toEqual([OWNER]);
  });
});
