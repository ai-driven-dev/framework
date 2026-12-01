import { describe, expect, it } from "vitest";
import { parseBuiltCatalog } from "../../../../../src/contexts/distribution/domain/catalog-parsers/built-catalog.js";

const AIDD_DEV = { kind: "local", path: "./plugins/aidd-dev" };
const named = (body: object) => JSON.stringify({ name: "aidd-framework", ...body });

describe("when a built catalog is read by the file it was written to", () => {
  it("reads a catalog that names plugins by a relative path as the typed-source format", () => {
    const text = named({ plugins: [{ name: "aidd-dev", source: "./plugins/aidd-dev" }] });

    expect(parseBuiltCatalog(text, ".claude-plugin/marketplace.json").plugins[0]?.source).toEqual(
      AIDD_DEV
    );
  });

  it("reads a catalog written at the Codex location as the Codex format", () => {
    const text = named({
      plugins: [{ name: "aidd-dev", source: { source: "local", path: "./plugins/aidd-dev" } }],
    });

    expect(parseBuiltCatalog(text, ".agents/plugins/marketplace.json").plugins[0]?.source).toEqual(
      AIDD_DEV
    );
  });

  it("reads a catalog written at the Copilot location under its plugin root", () => {
    const text = named({
      metadata: { pluginRoot: "./plugins" },
      plugins: [{ name: "aidd-dev", source: "aidd-dev" }],
    });

    expect(parseBuiltCatalog(text, ".plugin/marketplace.json").plugins[0]?.source).toEqual(
      AIDD_DEV
    );
  });

  it("reads a catalog written at any other location as the typed-source format", () => {
    const text = named({ plugins: [{ name: "aidd-dev", source: "./plugins/aidd-dev" }] });

    expect(parseBuiltCatalog(text, ".cursor-plugin/marketplace.json").plugins[0]?.source).toEqual(
      AIDD_DEV
    );
  });

  it("refuses a catalog that is not JSON, whatever format its location names", () => {
    expect(() => parseBuiltCatalog("not json", ".claude-plugin/marketplace.json")).toThrow(
      expect.objectContaining({ code: "invalid-plugin-manifest" })
    );
  });
});
