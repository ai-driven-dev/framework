import { describe, expect, it } from "vitest";
import {
  catalogChannel,
  isNewerRelease,
  releaseTagName,
  stableVersionOf,
} from "../../../../../src/contexts/distribution/domain/publish/catalog-refs.js";

describe("when the channel of a catalog is named", () => {
  it("is the tool for the default catalog and the tool with its variant otherwise", () => {
    expect([catalogChannel("claude"), catalogChannel("claude", "models")]).toEqual([
      "claude",
      "claude-models",
    ]);
  });
});

describe("when a release is named", () => {
  it("tags it with the tool and the version", () => {
    expect(releaseTagName("claude", "v1.1.0")).toBe("claude-v1.1.0");
  });

  it("refuses to name a tag for a version that is not a release", () => {
    expect(() => releaseTagName("claude", "v1.1.0-rc.1")).toThrow(
      expect.objectContaining({ code: "invalid-release-version" })
    );
  });
});

describe("when two release versions are compared", () => {
  it.each([
    ["v1.10.0", "v1.9.0", true],
    ["v2.0.0", "v1.99.99", true],
    ["v1.0.1", "v1.1.0", false],
    ["v1.1.0", "v1.1.0", false],
  ])("%s is newer than %s: %s", (version, than, newer) => {
    expect(isNewerRelease(version, than)).toBe(newer);
  });
});

describe("when the version a stable branch serves is read", () => {
  const tip = (...tags: string[]) => ({ stable: { commit: "c1", tags } });

  it("reads it off the one release tag of the tool on the tip", () => {
    expect(stableVersionOf("claude", tip("claude-v1.2.0"))).toBe("v1.2.0");
  });

  it("reads none from a tip tagged for another tool, whose name is as long", () => {
    expect(stableVersionOf("kimi", tip("kilo-v1.0.0"))).toBeUndefined();
  });

  it.each([
    ["no stable branch yet", {}],
    ["a tip with no tag", tip()],
    ["a tip tagged with a pre-release", tip("claude-v1.0.0-rc.1")],
    ["a tip carrying two release tags", tip("claude-v1.0.0", "claude-v1.0.1")],
  ])("reads none from %s", (_case, refs) => {
    expect(stableVersionOf("claude", refs)).toBeUndefined();
  });

  it("reads none from a variant tag on a default tip, and none from a default tag on a variant tip", () => {
    expect([
      stableVersionOf("claude", tip("claude-models-v1.0.0")),
      stableVersionOf("claude-models", tip("claude-v1.0.0")),
    ]).toEqual([undefined, undefined]);
  });

  it("reads the version off the variant tag on a variant tip", () => {
    expect(stableVersionOf("claude-models", tip("claude-models-v1.0.0"))).toBe("v1.0.0");
  });
});
