import { describe, expect, it } from "vitest";
import { scanToml } from "../../../../../src/contexts/installation/domain/merged-files/toml-scan.js";

describe("laying out a TOML text", () => {
  it("places each key in its table, a value spanning lines read as one", () => {
    const lines = ['a = """', "[not a table]", '"""', "[t]", "b = [", "  1,", "]", ""];
    const root = { path: [], header: -1, end: 3, listed: false };
    const t = { path: ["t"], header: 3, end: 7, listed: false };

    expect(scanToml(lines)).toStrictEqual({
      tables: [root, t],
      statements: [
        { path: ["a"], table: root, start: 0, end: 3 },
        { path: ["t", "b"], table: t, start: 4, end: 7 },
      ],
    });
  });

  it("reads a quoted name as one segment, a dotted key as its segments, a list of tables as listed", () => {
    const layout = scanToml(['["a.b".c]', "d.'e.f' = 1", "[[s]]", ""]);

    expect(layout.tables.map(({ path, listed }) => ({ path, listed }))).toStrictEqual([
      { path: [], listed: false },
      { path: ["a.b", "c"], listed: false },
      { path: ["s"], listed: true },
    ]);
    expect(layout.statements.map((s) => s.path)).toStrictEqual([["a.b", "c", "d", "e.f"]]);
  });
});
