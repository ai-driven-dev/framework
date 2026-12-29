import { describe, expect, it } from "vitest";
import { JsoncWriter } from "../../../../src/contexts/tools/infrastructure/jsonc-writer.adapter.js";

const writer = new JsoncWriter();

describe("when a config is rewritten over its current text", () => {
  it("keeps the comments around a key it changes and a key it adds", () => {
    const current = '{\n  // theme\n  "theme": "dark", /* end */\n  "mcp": {}\n}\n';

    const next = writer.rewrite(current, {
      theme: "dark",
      mcp: { docs: { type: "local" } },
      extra: 1,
    });

    expect(next).toContain("// theme");
    expect(next).toContain("/* end */");
    expect(JSON.parse(next.replace(/\/\/.*|\/\*.*?\*\//g, ""))).toEqual({
      theme: "dark",
      mcp: { docs: { type: "local" } },
      extra: 1,
    });
  });

  it.each(["null", '["not", "an", "object"]'])(
    "replaces a root of another kind than the next content: %s",
    (current) => {
      expect(JSON.parse(writer.rewrite(current, { a: 1 }))).toEqual({ a: 1 });
    }
  );

  it("drops a key the next content no longer has, leaving the rest", () => {
    const next = writer.rewrite('{\n  // kept\n  "a": 1,\n  "b": 2\n}\n', { a: 1 });

    expect(next).toContain("// kept");
    expect(next).not.toContain('"b"');
  });
});

describe("when a list is rewritten over its current text", () => {
  const LIST = '// mine\n[\n  // theirs\n  { "key": "a", "command": "x" },\n  { "key": "b" }\n]\n';

  it("takes out an item and keeps the comments around the others", () => {
    const next = writer.rewrite(LIST, [{ key: "a", command: "x" }]);

    expect(next).toContain("// mine");
    expect(next).toContain("// theirs");
    expect(next).not.toContain('"b"');
  });

  it("appends an item the list lacks after the ones it holds", () => {
    const next = writer.rewrite(LIST, [{ key: "a", command: "x" }, { key: "b" }, { key: "c" }]);

    expect(next.indexOf('"c"')).toBeGreaterThan(next.indexOf('"b"'));
    expect(next).toContain("// theirs");
  });

  it("knows an item by what it holds, whatever order its keys are written in", () => {
    expect(writer.rewrite(LIST, [{ command: "x", key: "a" }, { key: "b" }])).toBe(LIST);
  });
});
