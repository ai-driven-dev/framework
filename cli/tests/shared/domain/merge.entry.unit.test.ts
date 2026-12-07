import { describe, expect, it } from "vitest";
import { FileHash } from "../../../src/shared/domain/file-hash.js";
import {
  extractBundledMergeEntries,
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
  const at = { sectionKey: null, path: "f.json" };

  it("leaves out a key the bundle does not provide", () => {
    const merged = JSON.stringify({ shipped: 1, mine: 2 });

    const entries = extractBundledMergeEntries(merged, '{"shipped":1}', at);

    expect(Object.keys(entries)).toEqual(["shipped"]);
  });

  it("records a bundled key only while it holds what was shipped, nested keys included", () => {
    const shipped = '{"permissions":{"deny":["a"]},"model":"x"}';
    const merged = JSON.stringify({ permissions: { deny: ["a"], allow: ["mine"] }, model: "x" });

    const entries = extractBundledMergeEntries(merged, shipped, at);

    expect(entries).toStrictEqual({ model: FileHash.of('"x"') });
  });

  it("leaves out a bundled key the merged file does not hold", () => {
    const entries = extractBundledMergeEntries('{"mine":2}', '{"shipped":1}', at);

    expect(entries).toEqual({});
  });

  it("reads inside the section when one is given", () => {
    const merged = JSON.stringify({ env: { A: "1", MINE: "2" } });

    const entries = extractBundledMergeEntries(merged, '{"env":{"A":"1"}}', {
      sectionKey: "env",
      path: "f.json",
    });

    expect(Object.keys(entries)).toEqual(["A"]);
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
