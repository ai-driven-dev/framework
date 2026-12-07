import { describe, expect, it } from "vitest";
import { editToml } from "../../../../src/contexts/installation/infrastructure/toml-edit.js";

/** The edited text; a refusal fails the test with its reason. */
function textOf(...args: Parameters<typeof editToml>): string {
  const edit = editToml(...args);
  if ("reason" in edit) throw new Error(edit.reason);
  return edit.text;
}

const TEXT = '# mine\nmodel = "x"\n\n[profiles.own]\nmodel = "y"\n';
const BEFORE = { model: "x", profiles: { own: { model: "y" } } };

describe("editing the keys of a TOML text line by line", () => {
  it("adds a key above the first table, after the last line that holds something", () => {
    expect(textOf(TEXT, BEFORE, { ...BEFORE, policy: "on" })).toBe(
      '# mine\nmodel = "x"\npolicy = "on"\n\n[profiles.own]\nmodel = "y"\n'
    );
  });

  it("rewrites the line of a key whose value changed", () => {
    expect(textOf(TEXT, BEFORE, { ...BEFORE, model: "z" })).toBe(
      '# mine\nmodel = "z"\n\n[profiles.own]\nmodel = "y"\n'
    );
  });

  it("appends a table the text lacks after everything it holds", () => {
    const edited = textOf(TEXT, BEFORE, { ...BEFORE, servers: { docs: { command: "x" } } });

    expect(edited).toBe(`${TEXT}\n[servers.docs]\ncommand = "x"\n`);
  });

  it("appends a table the text lacks inside one it holds, leaving that one as it is", () => {
    const next = { ...BEFORE, profiles: { own: { model: "y" }, other: { model: "z" } } };

    expect(textOf(TEXT, BEFORE, next)).toBe(`${TEXT}\n[profiles.other]\nmodel = "z"\n`);
  });
});

describe("editing the keys inside the tables a TOML text holds", () => {
  const WITH_TABLE = "# mine\n[features]\n# keep\nweb = true\n\n[other]\nx = 1\n";
  const HELD = { features: { web: true }, other: { x: 1 } };

  it("adds a key at the end of the table that holds it, before the next table", () => {
    const next = { ...HELD, features: { web: true, hooks: true } };

    expect(textOf(WITH_TABLE, HELD, next)).toBe(
      "# mine\n[features]\n# keep\nweb = true\nhooks = true\n\n[other]\nx = 1\n"
    );
  });

  it("rewrites and takes out a key inside a table, line by line", () => {
    expect(textOf(WITH_TABLE, HELD, { ...HELD, features: { web: false } })).toBe(
      WITH_TABLE.replace("web = true", "web = false")
    );
    expect(textOf(WITH_TABLE, HELD, { features: { web: true } })).toBe(
      "# mine\n[features]\n# keep\nweb = true\n\n"
    );
  });

  it("reads a value spanning lines as one, a line in it starting with [ being no table", () => {
    const text = '# mine\nnote = """\n[not a table]\n"""\nlist = [\n  "a",\n]\n';
    const before = { note: "[not a table]\n", list: ["a"] };

    expect(textOf(text, before, { ...before, list: ["a", "b"], added: 1 })).toBe(
      '# mine\nnote = """\n[not a table]\n"""\nlist = [ "a", "b" ]\nadded = 1\n'
    );
  });

  it("keeps the line endings the text uses", () => {
    const text = "# mine\r\n[features]\r\nweb = true\r\n";

    expect(textOf(text, { features: { web: true } }, { features: { web: true, h: 1 } })).toBe(
      "# mine\r\n[features]\r\nweb = true\r\nh = 1\r\n"
    );
  });
});

describe("editing the TOML forms a line editor once rewrote whole", () => {
  it("finds a table whose name holds a quoted dot", () => {
    const text = '# mine\n["a.b"]\nx = 1\n';
    const before = { "a.b": { x: 1 } };

    expect(textOf(text, before, { "a.b": { x: 1, y: 2 } })).toBe('# mine\n["a.b"]\nx = 1\ny = 2\n');
  });

  it("edits a table next to a list of tables it leaves alone", () => {
    const text = '# mine\n[[servers]]\nname = "a"\n\n[features]\nweb = true\n';
    const before = { servers: [{ name: "a" }], features: { web: true } };

    expect(textOf(text, before, { ...before, features: { web: true, hooks: true } })).toBe(
      '# mine\n[[servers]]\nname = "a"\n\n[features]\nweb = true\nhooks = true\n'
    );
  });

  it("adds a key beside the dotted keys that define its table, dotted the same way", () => {
    const text = "# mine\nfeatures.web = true\nmodel = 1\n";
    const before = { features: { web: true }, model: 1 };

    expect(textOf(text, before, { ...before, features: { web: true, hooks: true } })).toBe(
      "# mine\nfeatures.web = true\nfeatures.hooks = true\nmodel = 1\n"
    );
  });

  it("declares a table only its subtables named, after them", () => {
    const text = "# mine\n[a.b]\nx = 1\n";
    const before = { a: { b: { x: 1 } } };

    expect(textOf(text, before, { a: { b: { x: 1 }, y: 2 } })).toBe(`${text}\n[a]\ny = 2\n`);
  });

  it.each([
    [
      "a key inside a list of tables",
      "[[s]]\nx = 1\n",
      { s: [{ x: 1 }] },
      { s: [{ x: 2 }] },
      "[[s]] is a list of tables",
    ],
    [
      "a key inside an inline table",
      "t = { x = 1 }\n",
      { t: { x: 1 } },
      { t: { x: 1, y: 2 } },
      "t is written as an inline table",
    ],
    [
      "a key whose quoted name holds an escape",
      '"a\\"b" = 1\n',
      { 'a"b': 1 },
      { 'a"b': 1, c: 2 },
      "line 1 names a key with an escape sequence",
    ],
    [
      "a table whose quoted name holds an escape",
      '["a\\tb"]\nx = 1\n',
      { "a\tb": { x: 1 } },
      { "a\tb": { x: 1, y: 2 } },
      "line 1 names a key with an escape sequence",
    ],
  ])("says why it cannot edit %s", (_, text, before, next, reason) => {
    expect(editToml(text, before, next)).toStrictEqual({ reason: expect.stringContaining(reason) });
  });
});
