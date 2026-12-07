import { beforeEach, describe, expect, it, vi } from "vitest";

import { PluginFetchError } from "../../../../src/contexts/distribution/contract/distribution.error.js";
import { GitCloner } from "../../../../src/contexts/distribution/infrastructure/git-cloner-adapter.js";
import { anAwaitedGit } from "../testing/awaited-git.fake.js";

const runGit = vi.fn(async (..._call: unknown[]): Promise<string> => "");
const git = anAwaitedGit((...call) => runGit(...call));

const NO_HELPER = ["-c", "credential.helper="];

const REQUEST = {
  authUrl: "https://token@github.com/acme/repo.git",
  displayUrl: "https://github.com/acme/repo.git",
  targetDir: "/cache/repo",
};

const LONG_PATHS = ["--config", "core.longpaths=true"];

describe("cloning a repository", () => {
  beforeEach(() => {
    runGit.mockReset().mockResolvedValue("");
  });

  it("clones one commit deep, on the ref when there is one", async () => {
    await new GitCloner(git).cloneShallow({ ...REQUEST, ref: "v1" });

    expect(runGit).toHaveBeenCalledWith(
      ".",
      [
        ...NO_HELPER,
        "clone",
        ...LONG_PATHS,
        "--depth",
        "1",
        "--branch",
        "v1",
        "--",
        REQUEST.authUrl,
        REQUEST.targetDir,
      ],
      { userConfig: true }
    );
  });

  it("clones without blobs, then checks out only the subpath", async () => {
    await new GitCloner(git).cloneSparse(REQUEST, "packages/one");

    expect(runGit.mock.calls).toEqual([
      [
        ".",
        [
          ...NO_HELPER,
          "clone",
          ...LONG_PATHS,
          "--filter=blob:none",
          "--no-checkout",
          "--",
          REQUEST.authUrl,
          REQUEST.targetDir,
        ],
        { userConfig: true },
      ],
      [
        REQUEST.targetDir,
        [...NO_HELPER, "sparse-checkout", "set", "packages/one"],
        { userConfig: true },
      ],
      [REQUEST.targetDir, [...NO_HELPER, "checkout", "HEAD"], { userConfig: true }],
    ]);
  });

  it("keeps the helper of the person for an address that carries no token", async () => {
    const url = "https://github.com/acme/repo.git";

    await new GitCloner(git).cloneShallow({ ...REQUEST, authUrl: url });

    expect(runGit.mock.calls[0]?.[1]).toEqual([
      "clone",
      ...LONG_PATHS,
      "--depth",
      "1",
      "--",
      url,
      REQUEST.targetDir,
    ]);
  });

  it("names an authentication failure without the credential the clone ran with", async () => {
    runGit.mockRejectedValue(new Error("Authentication failed for https://token@github.com/x"));

    const failure = await failureOf(() => new GitCloner(git).cloneShallow(REQUEST));

    expect(failure.detail).toContain("Authentication failed");
    expect(failure.detail).not.toContain("token@");
  });

  it("scrubs the credential from any other clone failure", async () => {
    runGit.mockRejectedValue(new Error("fatal: https://token@github.com/x unreachable"));

    const failure = await failureOf(() => new GitCloner(git).cloneShallow(REQUEST));

    expect(failure.detail).toContain("git clone failed");
    expect(failure.detail).not.toContain("token@");
  });
});

async function failureOf(run: () => Promise<void>): Promise<PluginFetchError> {
  try {
    await run();
  } catch (err) {
    if (err instanceof PluginFetchError) return err;
    throw err;
  }
  throw new Error("the clone did not fail");
}
