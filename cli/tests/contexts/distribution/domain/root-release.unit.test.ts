import { describe, expect, it } from "vitest";
import {
  isComponentReleaseTag,
  rootReleaseTags,
} from "../../../../src/contexts/distribution/domain/root-release.js";

describe("picking the root release tags", () => {
  it("drops release-please per-component tags", () => {
    expect(rootReleaseTags(["aidd-refine-v1.0.0", "v4.0.0", "aidd-context-v1.0.0"])).toEqual([
      "v4.0.0",
    ]);
  });

  it("keeps a root tag carrying a prerelease suffix", () => {
    expect(rootReleaseTags(["v3.7.3-pm.1"])).toEqual(["v3.7.3-pm.1"]);
  });

  it("drops a v that is not followed by a digit", () => {
    expect(rootReleaseTags(["vnext", "v"])).toEqual([]);
  });

  it("keeps the order it was given", () => {
    expect(rootReleaseTags(["v4.0.0", "v3.9.1", "v10.0.0"])).toEqual([
      "v4.0.0",
      "v3.9.1",
      "v10.0.0",
    ]);
  });
});

describe("recognising a release-please component tag", () => {
  it.each(["cli-v5.9.0", "aidd-dev-v2.10.0", "aidd-context-v2.13.0-beta.1"])(
    "takes %s for one",
    (ref) => {
      expect(isComponentReleaseTag(ref)).toBe(true);
    }
  );

  it.each([
    "v5.15.0",
    "v3.7.3-pm.1",
    "main",
    "feat/cli-v2-rework",
    "8f3a2c1",
    "my-v2",
    "release-v5.15.0",
    "hotfix-v5.9.1",
    "cli-v5.9.0-hotfix/x",
  ])("takes %s for a ref a person may mean", (ref) => {
    expect(isComponentReleaseTag(ref)).toBe(false);
  });
});
