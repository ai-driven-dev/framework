import { describe, expect, it } from "vitest";
import { pluginVersionOf } from "../../../../../src/contexts/distribution/domain/publish/plugin-manifest-version.js";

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
