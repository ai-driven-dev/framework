import { describe, expect, it } from "vitest";
import { itemsOver } from "../../../../src/contexts/installation/infrastructure/json-list-edit.js";

const TEXT = '// mine\n[\n  // theirs\n  { "key": "a" },\n  { "key": "b" }\n]\n';

describe("editing a list file item by item", () => {
  it("takes out an item and keeps the comments around the others", () => {
    const edited = itemsOver(TEXT, [{ key: "a" }]);

    expect(edited).toContain("// mine");
    expect(edited).toContain("// theirs");
    expect(edited).not.toContain('"b"');
  });

  it("appends an item the list lacks after the ones it holds", () => {
    const edited = itemsOver(TEXT, [{ key: "a" }, { key: "b" }, { key: "c" }]);

    expect(edited.indexOf('"c"')).toBeGreaterThan(edited.indexOf('"b"'));
    expect(edited).toContain("// theirs");
  });
});
