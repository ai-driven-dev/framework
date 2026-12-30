import { describe, expect, it } from "vitest";
import { buildFileFilter } from "../../../../../src/contexts/installation/application/restore/restore-inputs.js";

describe("filtering the files of a restore", () => {
  it("lets every path through when no file was named", () => {
    expect(buildFileFilter(undefined)).toBeNull();
    expect(buildFileFilter([])).toBeNull();
  });

  it("matches a named file exactly", () => {
    const keep = buildFileFilter([".vscode/settings.json"]);
    expect(keep?.(".vscode/settings.json")).toBe(true);
    expect(keep?.(".vscode/settings.json.bak")).toBe(false);
  });

  it("matches a directory, named with or without its slash, by prefix", () => {
    for (const entry of [".cursor/rules", ".cursor/rules/"]) {
      const keep = buildFileFilter([entry]);
      expect(keep?.(".cursor/rules/a.mdc")).toBe(true);
      expect(keep?.(".cursor/rulesets/a.mdc")).toBe(false);
    }
  });
});
