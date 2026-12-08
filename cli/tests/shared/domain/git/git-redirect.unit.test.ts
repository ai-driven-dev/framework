import { describe, expect, it } from "vitest";
import { gitRedirectEnvironment } from "../../../../src/shared/domain/git/git-redirect.js";

describe("when a run reaches a remote at another address", () => {
  it("rewrites the one to the other with a single Git configuration pair", () => {
    expect(
      gitRedirectEnvironment({ from: "https://example.test/c.git", to: "/srv/c.git" })
    ).toStrictEqual({
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "url./srv/c.git.insteadOf",
      GIT_CONFIG_VALUE_0: "https://example.test/c.git",
    });
  });
});
