import { describe, expect, it } from "vitest";
import { InvalidReleaseVersionError } from "../../../../../src/contexts/distribution/contract/distribution.error.js";
import { assertReleaseVersion } from "../../../../../src/contexts/distribution/contract/publish/release-version.js";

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
