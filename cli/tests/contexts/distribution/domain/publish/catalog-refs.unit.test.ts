import { describe, expect, it } from "vitest";
import { InvalidReleaseVersionError } from "../../../../../src/contexts/distribution/contract/distribution.error.js";
import {
  assertReleaseVersion,
  isNewerRelease,
  releaseTagName,
  stableBranchName,
  stableVersionOf,
} from "../../../../../src/contexts/distribution/domain/publish/catalog-refs.js";

describe("when a release version is checked", () => {
  it.each(["v1.0.0", "v0.12.3", "v10.20.30"])("accepts %s", (version) => {
    expect(() => assertReleaseVersion(version)).not.toThrow();
  });

  it.each(["1.2.0", "v1.2.0-rc.1", "v1.2", "v01.2.0", "v1.2.0+build", " v1.2.0", "v1.2.0\n"])(
    "refuses %j with its version",
    (version) => {
      expect(() => assertReleaseVersion(version)).toThrow(
        expect.objectContaining({ code: new InvalidReleaseVersionError(version).code, version })
      );
    }
  );
});

describe("when a release is named", () => {
  it("tags it with the tool and the version, and serves it on the tool's own branch", () => {
    expect([releaseTagName("claude", "v1.1.0"), stableBranchName("claude")]).toEqual([
      "claude-v1.1.0",
      "claude",
    ]);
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
});
