import { describe, expect, it } from "vitest";
import { parseCodexMarketplaceCatalog } from "../../../../../src/contexts/distribution/domain/catalog-parsers/codex-marketplace-catalog.js";

const entry = (over: object = {}) => ({
  name: "aidd-dev",
  source: { source: "local", path: "./plugins/aidd-dev" },
  policy: { installation: "AVAILABLE" },
  category: "Developer Tools",
  ...over,
});
const catalog = (plugins: unknown[], over: object = {}) =>
  JSON.stringify({ name: "aidd-framework", interface: { displayName: "x" }, plugins, ...over });

describe("parsing a Codex marketplace catalog", () => {
  it("reads the catalog name and each plugin as a local source at the path it names", () => {
    expect(parseCodexMarketplaceCatalog(catalog([entry()]))).toEqual({
      name: "aidd-framework",
      plugins: [
        {
          name: "aidd-dev",
          source: { kind: "local", path: "./plugins/aidd-dev" },
          recommended: false,
          strict: false,
        },
      ],
    });
  });

  it.each([
    ["has none", undefined],
    ["has an empty one", ""],
    ["has one that is no text", 3],
  ])("reads no name from a catalog that %s", (_case, name) => {
    expect(parseCodexMarketplaceCatalog(catalog([], { name }))).toStrictEqual({ plugins: [] });
  });

  it.each([
    ["text that is not JSON", "not json", "valid JSON"],
    ["a JSON value that is not an object", "[]", "JSON object"],
    ["an object with no plugin list", JSON.stringify({ name: "x" }), "plugins"],
    ["a plugin that is not an object", catalog([1]), "plugins[0]"],
    ["a plugin with no name", catalog([entry({ name: undefined })]), "plugins[0].name"],
    ["a plugin with an empty name", catalog([entry({ name: "" })]), "plugins[0].name"],
    ["a plugin whose name is no text", catalog([entry({ name: 3 })]), "plugins[0].name"],
    [
      "a local source with an empty path",
      catalog([entry({ source: { source: "local", path: "" } })]),
      "plugins[0].source",
    ],
    [
      "a local source whose path is no text",
      catalog([entry({ source: { source: "local", path: 3 } })]),
      "plugins[0].source",
    ],
    ["a plugin with no source", catalog([entry({ source: undefined })]), "plugins[0].source"],
    [
      "a plugin read from a repository",
      catalog([entry({ source: { source: "github", repo: "a/b" } })]),
      "plugins[0].source",
    ],
    [
      "a local source with no path",
      catalog([entry({ source: { source: "local" } })]),
      "plugins[0].source",
    ],
    [
      "a source of another kind that names a path",
      catalog([entry({ source: { kind: "git-subdir", url: "u", path: "p" } })]),
      "plugins[0].source",
    ],
  ])("refuses %s and says where", (_case, text, where) => {
    expect(() => parseCodexMarketplaceCatalog(text)).toThrow(
      expect.objectContaining({
        code: "invalid-plugin-manifest",
        detail: expect.stringContaining(where),
      })
    );
  });
});
