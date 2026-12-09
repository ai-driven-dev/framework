import { describe, expect, it } from "vitest";
import { FileHash } from "../../../src/shared/domain/file-hash.js";
import {
  entriesAiddWrote,
  extractMergeEntries,
  hashJsonEntries,
} from "../../../src/shared/domain/merge.js";

describe("extracting the entries of a merge file", () => {
  describe("with section key", () => {
    it("extracts per-entry hashes from a nested section", () => {
      const json = JSON.stringify({
        mcpServers: {
          playwright: { command: "npx", args: ["-y", "playwright-mcp"] },
          github: { command: "gh", args: ["mcp"] },
        },
      });
      const entries = extractMergeEntries(json, "mcpServers", "f.json");
      expect(Object.keys(entries)).toEqual(["playwright", "github"]);
      expect(entries.playwright.value).toBe(
        FileHash.of(JSON.stringify({ command: "npx", args: ["-y", "playwright-mcp"] })).value
      );
      expect(entries.github.value).toBe(
        FileHash.of(JSON.stringify({ command: "gh", args: ["mcp"] })).value
      );
    });

    it("returns empty map when section key is missing", () => {
      const json = JSON.stringify({ other: {} });
      const entries = extractMergeEntries(json, "mcpServers", "f.json");
      expect(entries).toEqual({});
    });

    it("returns empty map when section is not an object", () => {
      const json = JSON.stringify({ mcpServers: "not an object" });
      const entries = extractMergeEntries(json, "mcpServers", "f.json");
      expect(entries).toEqual({});
    });
  });

  describe("without section key (top-level)", () => {
    it("extracts per-entry hashes from top-level keys", () => {
      const json = JSON.stringify({
        "editor.formatOnSave": true,
        "editor.tabSize": 2,
      });
      const entries = extractMergeEntries(json, null, "f.json");
      expect(Object.keys(entries)).toEqual(["editor.formatOnSave", "editor.tabSize"]);
      expect(entries["editor.formatOnSave"].value).toBe(FileHash.of(JSON.stringify(true)).value);
    });
  });

  describe("edge cases", () => {
    it("returns empty map for empty JSON object", () => {
      const entries = extractMergeEntries("{}", "mcpServers", "f.json");
      expect(entries).toEqual({});
    });

    it("returns empty map for empty section", () => {
      const json = JSON.stringify({ mcpServers: {} });
      const entries = extractMergeEntries(json, "mcpServers", "f.json");
      expect(entries).toEqual({});
    });

    it("returns empty map for empty top-level object without section key", () => {
      const entries = extractMergeEntries("{}", null, "f.json");
      expect(entries).toEqual({});
    });

    it("returns empty map when section value is an array", () => {
      const json = JSON.stringify({ mcpServers: [1, 2, 3] });
      const entries = extractMergeEntries(json, "mcpServers", "f.json");
      expect(entries).toEqual({});
    });

    it("refuses malformed JSON, naming the file", () => {
      expect(() => extractMergeEntries("not valid json {{{", "mcpServers", ".mcp.json")).toThrow(
        expect.objectContaining({ code: "json-parse", path: ".mcp.json" })
      );
    });

    it("handles JSONC content with comments and trailing commas", () => {
      const jsonc = `{
        // line comment
        "mcpServers": {
          /** block comment **/
          "playwright": { "command": "npx", "args": ["-y", "pkg"] },
        }
      }`;
      const entries = extractMergeEntries(jsonc, "mcpServers", "f.json");
      expect(Object.keys(entries)).toEqual(["playwright"]);
    });

    it("produces deterministic hashes for identical values", () => {
      const json = JSON.stringify({
        mcpServers: {
          a: { command: "npx", args: ["-y", "pkg"] },
          b: { command: "npx", args: ["-y", "pkg"] },
        },
      });
      const entries = extractMergeEntries(json, "mcpServers", "f.json");
      expect(entries.a.value).toBe(entries.b.value);
    });
  });
});

describe("extracting the entries a bundle provides", () => {
  const at = { sectionKey: null, path: "f.json", strategy: "user-prime" as const };

  it("leaves out a key the bundle does not provide", () => {
    const merged = JSON.stringify({ shipped: 1, mine: 2 });

    const entries = entriesAiddWrote(
      { merged: merged, shipped: '{"shipped":1}', before: null, earlier: {} },
      at
    );

    expect(Object.keys(entries)).toEqual(["shipped"]);
  });

  it("records a bundled key only while it holds what was shipped, nested keys included", () => {
    const shipped = '{"permissions":{"deny":["a"]},"model":"x"}';
    const merged = JSON.stringify({ permissions: { deny: ["a"], allow: ["mine"] }, model: "x" });

    const entries = entriesAiddWrote(
      { merged: merged, shipped: shipped, before: null, earlier: {} },
      at
    );

    expect(entries).toStrictEqual({ model: FileHash.of('"x"') });
  });

  it("leaves out a bundled key the merged file does not hold", () => {
    const entries = entriesAiddWrote(
      { merged: '{"mine":2}', shipped: '{"shipped":1}', before: null, earlier: {} },
      at
    );

    expect(entries).toEqual({});
  });

  it("reads inside the section when one is given", () => {
    const merged = JSON.stringify({ env: { A: "1", MINE: "2" } });

    const entries = entriesAiddWrote(
      { merged: merged, shipped: '{"env":{"A":"1"}}', before: null, earlier: {} },
      {
        sectionKey: "env",
        path: "f.json",
        strategy: "user-prime",
      }
    );

    expect(Object.keys(entries)).toEqual(["A"]);
  });
});

describe("recording a file the person already had", () => {
  const at = { sectionKey: null, path: "f.json", strategy: "user-prime" as const };

  it("leaves out a key the person had before the merge, even one equal to the shipped value", () => {
    const theirs = '{"shipped":1,"other":2}';

    const entries = entriesAiddWrote(
      { merged: theirs, shipped: '{"shipped":1,"added":3}', before: theirs, earlier: {} },
      at
    );

    expect(Object.keys(entries)).toStrictEqual([]);
  });

  it("records a key a framework-prime merge wrote over the person's value, aidd's value winning", () => {
    const entries = entriesAiddWrote(
      { merged: '{"k":"V2"}', shipped: '{"k":"V2"}', before: '{"k":"P"}', earlier: {} },
      { ...at, strategy: "framework-prime" }
    );

    expect(Object.keys(entries)).toStrictEqual(["k"]);
  });

  it("leaves out a key aidd recorded earlier that the person has since changed", () => {
    const entries = entriesAiddWrote(
      {
        merged: '{"k":"P"}',
        shipped: '{"k":"P"}',
        before: '{"k":"P"}',
        earlier: { k: FileHash.of('"V1"') },
      },
      at
    );

    expect(entries).toStrictEqual({});
  });

  it("records a key the file lacked before the merge, and one aidd recorded there earlier", () => {
    const entries = entriesAiddWrote(
      {
        merged: '{"moved":1,"added":3}',
        shipped: '{"moved":1,"added":3}',
        before: '{"moved":0}',
        earlier: { moved: FileHash.of("0") },
      },
      at
    );

    expect(Object.keys(entries).sort()).toStrictEqual(["added", "moved"]);
  });
});

describe("hashing the entries of a JSON file", () => {
  it("hashes each top-level value, one entry per key", () => {
    const entries = hashJsonEntries({ a: 1, b: "two" });
    expect(entries.a.value).toBe(FileHash.of(JSON.stringify(1)).value);
    expect(entries.b.value).toBe(FileHash.of(JSON.stringify("two")).value);
  });

  it("backs extractMergeEntries with the same hashing logic", () => {
    const json = JSON.stringify({ env: { FOO: "bar" } });
    const viaExtract = extractMergeEntries(json, "env", "f.json");
    const viaHash = hashJsonEntries({ FOO: "bar" });
    expect(viaExtract.FOO.value).toBe(viaHash.FOO.value);
  });
});
