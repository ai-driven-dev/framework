import { describe, expect, it } from "vitest";
import { scanToml } from "../../../../../src/contexts/installation/domain/merged-files/toml-scan.js";

describe("laying out a TOML text", () => {
  it("places each key in its table, a value spanning lines read as one", () => {
    const lines = ['a = """', "[not a table]", '"""', "[t]", "b = [", "  1,", "]", ""];

    expect(scanToml(lines)).toStrictEqual({
      tables: [
        { name: "", header: -1, end: 3 },
        { name: "t", header: 3, end: 7 },
      ],
      statements: [
        { table: "", key: "a", start: 0, end: 3 },
        { table: "t", key: "b", start: 4, end: 7 },
      ],
    });
  });

  it("does not lay out a list of tables", () => {
    expect(scanToml(["[[servers]]", 'name = "a"'])).toBeNull();
  });
});
