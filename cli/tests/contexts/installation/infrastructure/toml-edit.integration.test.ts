import { describe, expect, it } from "vitest";
import { editToml } from "../../../../src/contexts/installation/infrastructure/toml-edit.js";

const TEXT = '# mine\nmodel = "x"\n\n[profiles.own]\nmodel = "y"\n';
const BEFORE = { model: "x", profiles: { own: { model: "y" } } };

describe("editing the keys of a TOML text line by line", () => {
  it("adds a key above the first table, after the last line that holds something", () => {
    expect(editToml(TEXT, BEFORE, { ...BEFORE, policy: "on" })).toBe(
      '# mine\nmodel = "x"\npolicy = "on"\n\n[profiles.own]\nmodel = "y"\n'
    );
  });

  it("rewrites the line of a key whose value changed", () => {
    expect(editToml(TEXT, BEFORE, { ...BEFORE, model: "z" })).toBe(
      '# mine\nmodel = "z"\n\n[profiles.own]\nmodel = "y"\n'
    );
  });

  it("appends a table the text lacks after everything it holds", () => {
    const edited = editToml(TEXT, BEFORE, { ...BEFORE, servers: { docs: { command: "x" } } });

    expect(edited).toBe(`${TEXT}\n[servers.docs]\ncommand = "x"\n`);
  });

  it("appends a table the text lacks inside one it holds, leaving that one as it is", () => {
    const next = { ...BEFORE, profiles: { own: { model: "y" }, other: { model: "z" } } };

    expect(editToml(TEXT, BEFORE, next)).toBe(`${TEXT}\n[profiles.other]\nmodel = "z"\n`);
  });
});

describe("editing the keys inside the tables a TOML text holds", () => {
  const WITH_TABLE = "# mine\n[features]\n# keep\nweb = true\n\n[other]\nx = 1\n";
  const HELD = { features: { web: true }, other: { x: 1 } };

  it("adds a key at the end of the table that holds it, before the next table", () => {
    const next = { ...HELD, features: { web: true, hooks: true } };

    expect(editToml(WITH_TABLE, HELD, next)).toBe(
      "# mine\n[features]\n# keep\nweb = true\nhooks = true\n\n[other]\nx = 1\n"
    );
  });

  it("rewrites and takes out a key inside a table, line by line", () => {
    expect(editToml(WITH_TABLE, HELD, { ...HELD, features: { web: false } })).toBe(
      WITH_TABLE.replace("web = true", "web = false")
    );
    expect(editToml(WITH_TABLE, HELD, { features: { web: true } })).toBe(
      "# mine\n[features]\n# keep\nweb = true\n\n"
    );
  });

  it("reads a value spanning lines as one, a line in it starting with [ being no table", () => {
    const text = '# mine\nnote = """\n[not a table]\n"""\nlist = [\n  "a",\n]\n';
    const before = { note: "[not a table]\n", list: ["a"] };

    expect(editToml(text, before, { ...before, list: ["a", "b"], added: 1 })).toBe(
      '# mine\nnote = """\n[not a table]\n"""\nlist = [ "a", "b" ]\nadded = 1\n'
    );
  });

  it("keeps the line endings the text uses", () => {
    const text = "# mine\r\n[features]\r\nweb = true\r\n";

    expect(editToml(text, { features: { web: true } }, { features: { web: true, h: 1 } })).toBe(
      "# mine\r\n[features]\r\nweb = true\r\nh = 1\r\n"
    );
  });
});
