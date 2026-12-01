import { describe, expect, it } from "vitest";
import {
  DEFAULT_FRAMEWORK_REPO,
  isComponentReleaseTag,
  remoteFrameworkSource,
} from "../../../../src/contexts/distribution/contract/framework-source.js";

describe("naming the framework's remote source", () => {
  it("names the framework's own repository, at its tip, when given nothing", () => {
    expect(DEFAULT_FRAMEWORK_REPO).toBe("ai-driven-dev/framework");
    expect(remoteFrameworkSource()).toStrictEqual({
      kind: "github",
      repo: DEFAULT_FRAMEWORK_REPO,
      ref: undefined,
    });
  });
});

describe("recognising a release-please component tag", () => {
  it.each(["cli-v5.9.0", "aidd-dev-v2.10.0", "aidd-context-v2.13.0-beta.1"])(
    "takes %s for one",
    (ref) => {
      expect(isComponentReleaseTag(ref)).toBe(true);
    }
  );

  it.each(["v5.15.0", "v3.7.3-pm.1", "main", "feat/cli-v2-rework", "8f3a2c1", "my-v2"])(
    "takes %s for a ref a person may mean",
    (ref) => {
      expect(isComponentReleaseTag(ref)).toBe(false);
    }
  );
});
