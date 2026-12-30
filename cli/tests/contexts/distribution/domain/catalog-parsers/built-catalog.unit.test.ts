import { describe, expect, it } from "vitest";
import { parseBuiltCatalog } from "../../../../../src/contexts/distribution/domain/catalog-parsers/built-catalog.js";

const AIDD_DEV = { kind: "local", path: "./plugins/aidd-dev" };
const named = (body: object) => JSON.stringify({ name: "aidd-framework", ...body });

describe("when a built catalog is read in the format its caller names", () => {
  it("reads the typed-source format", () => {
    const text = named({ plugins: [{ name: "aidd-dev", source: "./plugins/aidd-dev" }] });

    expect(parseBuiltCatalog(text, "typed-source").plugins[0]?.source).toEqual(AIDD_DEV);
  });

  it("reads the local-source format, as Codex writes it", () => {
    const text = named({
      plugins: [{ name: "aidd-dev", source: { source: "local", path: "./plugins/aidd-dev" } }],
    });

    expect(parseBuiltCatalog(text, "local-source").plugins[0]?.source).toEqual(AIDD_DEV);
  });

  it("reads the plugin-root format, as Copilot writes it", () => {
    const text = named({
      metadata: { pluginRoot: "./plugins" },
      plugins: [{ name: "aidd-dev", source: "aidd-dev" }],
    });

    expect(parseBuiltCatalog(text, "plugin-root").plugins[0]?.source).toEqual(AIDD_DEV);
  });

  it("reads a catalog by the format it is told, not by the shape it finds", () => {
    const text = named({
      plugins: [{ name: "aidd-dev", source: { source: "local", path: "./plugins/aidd-dev" } }],
    });

    expect(() => parseBuiltCatalog(text, "typed-source")).toThrow(
      expect.objectContaining({ code: "invalid-plugin-source" })
    );
  });

  it("refuses a catalog that is not JSON", () => {
    expect(() => parseBuiltCatalog("not json", "typed-source")).toThrow(
      expect.objectContaining({ code: "invalid-plugin-manifest" })
    );
  });
});
