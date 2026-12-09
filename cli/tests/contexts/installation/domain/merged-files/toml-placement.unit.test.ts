import { describe, expect, it } from "vitest";
import { placeKey } from "../../../../../src/contexts/installation/domain/merged-files/toml-placement.js";
import { scanToml } from "../../../../../src/contexts/installation/domain/merged-files/toml-scan.js";

const kindOf = (text: string, path: string[]) => placeKey(scanToml(text.split("\n")), path).kind;

describe("placing a key in a TOML text", () => {
  it.each([
    ["the key it already holds", "a = 1\n", ["a"], "at"],
    ["a table it holds", "[t]\nx = 1\n", ["t", "y"], "into"],
    ["the dotted keys defining its table", "t.x = 1\n", ["t", "y"], "into"],
    ["a table only its subtables name", "[t.u]\nx = 1\n", ["t", "y"], "new-table"],
    ["an inline table", "t = { x = 1 }\n", ["t", "y"], "refused"],
    ["a list of tables", "[[t]]\nx = 1\n", ["t"], "refused"],
  ])("places a key in %s", (_, text, path, kind) => {
    expect(kindOf(text, path)).toBe(kind);
  });

  it("writes a key beside dotted keys under the path relative to their table", () => {
    const place = placeKey(scanToml(["[s]", "t.x = 1", ""]), ["s", "t", "y"]);

    expect(place).toMatchObject({ kind: "into", after: 2, as: ["t", "y"] });
  });
});
