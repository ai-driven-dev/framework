import { describe, expect, it } from "vitest";
import {
  pluginVersionOf,
  readHostedCatalog,
} from "../../../../../src/contexts/distribution/domain/publish/hosted-catalog.js";

const catalog = (body: object) => JSON.stringify({ name: "aidd-framework", ...body });

describe("when a built catalog is read", () => {
  it("reads the plugin directories of a catalog that names them by a relative path", () => {
    const text = catalog({ plugins: [{ name: "aidd-dev", source: "./plugins/aidd-dev" }] });

    expect(readHostedCatalog(text)).toEqual({
      name: "aidd-framework",
      plugins: [{ name: "aidd-dev", dir: "./plugins/aidd-dev" }],
    });
  });

  it("reads the plugin directories of a catalog that names them by a typed local source", () => {
    const text = catalog({
      plugins: [{ name: "aidd-dev", source: { source: "local", path: "./plugins/aidd-dev" } }],
    });

    expect(readHostedCatalog(text).plugins).toEqual([
      { name: "aidd-dev", dir: "./plugins/aidd-dev" },
    ]);
  });

  it("reads the plugin directories of a catalog that names them under a plugin root", () => {
    const text = catalog({
      metadata: { pluginRoot: "./plugins" },
      plugins: [{ name: "aidd-dev", source: "aidd-dev" }],
    });

    expect(readHostedCatalog(text).plugins).toEqual([
      { name: "aidd-dev", dir: "./plugins/aidd-dev" },
    ]);
  });

  it("reads no name from a catalog that has none", () => {
    expect(readHostedCatalog(JSON.stringify({ plugins: [] })).name).toBeUndefined();
  });

  it("reads a typed local source under a plugin root as the path it names", () => {
    const text = catalog({
      metadata: { pluginRoot: "./plugins" },
      plugins: [{ name: "aidd-dev", source: { source: "local", path: "./elsewhere/aidd-dev" } }],
    });

    expect(readHostedCatalog(text).plugins).toEqual([
      { name: "aidd-dev", dir: "./elsewhere/aidd-dev" },
    ]);
  });

  it.each([
    ["text that is not JSON", "not json", "plugin list"],
    ["a JSON value that is not an object", "[]", "plugin list"],
    ["an object with no plugin list", catalog({}), "plugin list"],
    ["a plugin that is not an object", catalog({ plugins: [1] }), "plugins[0]"],
    ["a plugin with no name", catalog({ plugins: [{ source: "./p" }] }), "plugins[0]"],
    ["a plugin with no source", catalog({ plugins: [{ name: "p" }] }), "plugins[0]"],
    [
      "a plugin read from a repository",
      catalog({ plugins: [{ name: "p", source: { source: "github", repo: "a/b" } }] }),
      "plugins[0]",
    ],
  ])("refuses %s and says where", (_case, text, where) => {
    expect(() => readHostedCatalog(text)).toThrow(
      expect.objectContaining({
        code: "invalid-plugin-manifest",
        detail: expect.stringContaining(where),
      })
    );
  });
});

describe("when the version of a built plugin is read from its manifest", () => {
  it("reads the version the manifest declares", () => {
    expect(pluginVersionOf('{"name":"aidd-dev","version":"2.13.0"}')).toBe("2.13.0");
  });

  it.each([
    ["no manifest", undefined],
    ["a manifest that is not JSON", "nope"],
    ["a manifest that is not an object", "[]"],
    ["a manifest with no version", '{"name":"aidd-dev"}'],
    ["a manifest with an empty version", '{"version":""}'],
    ["a manifest whose version is not text", '{"version":2}'],
  ])("reads none from %s", (_case, text) => {
    expect(pluginVersionOf(text)).toBeUndefined();
  });
});
