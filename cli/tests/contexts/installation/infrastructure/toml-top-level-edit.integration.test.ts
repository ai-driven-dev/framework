import { describe, expect, it } from "vitest";
import { editTopLevel } from "../../../../src/contexts/installation/infrastructure/toml-top-level-edit.js";

const TEXT = '# mine\nmodel = "x"\n\n[profiles.own]\nmodel = "y"\n';
const BEFORE = { model: "x", profiles: { own: { model: "y" } } };

describe("editing the top-level keys of a TOML text line by line", () => {
  it("adds a key above the first table, after the last line that holds something", () => {
    expect(editTopLevel(TEXT, BEFORE, { ...BEFORE, policy: "on" })).toBe(
      '# mine\nmodel = "x"\npolicy = "on"\n\n[profiles.own]\nmodel = "y"\n'
    );
  });

  it("rewrites the line of a key whose value changed", () => {
    expect(editTopLevel(TEXT, BEFORE, { ...BEFORE, model: "z" })).toBe(
      '# mine\nmodel = "z"\n\n[profiles.own]\nmodel = "y"\n'
    );
  });

  it("answers null where the change reaches a table", () => {
    expect(
      editTopLevel(TEXT, BEFORE, { model: "x", profiles: { own: { model: "z" } } })
    ).toBeNull();
    expect(editTopLevel(TEXT, BEFORE, { model: "x" })).toBeNull();
  });
});
