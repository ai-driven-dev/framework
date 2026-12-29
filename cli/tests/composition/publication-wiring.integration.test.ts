import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wireDistribution } from "../../src/composition/contexts/distribution.js";
import type { PushMode } from "../../src/contexts/distribution/ports/publish/catalog-session.js";
import { FileAdapter } from "../../src/shared/infrastructure/file-adapter.js";
import { GitAdapter } from "../../src/shared/infrastructure/git-adapter.js";
import { HttpClient } from "../../src/shared/infrastructure/http-client.js";
import { aGitCatalogRemote } from "../contexts/distribution/testing/git-catalog-remote.builder.js";
import {
  aBareRemote,
  type GitRemote,
} from "../contexts/distribution/testing/git-remote.builder.js";
import { ambientUserConfigDir } from "../shared/testing/ambient-machine.builder.js";
import { CapturingLogger } from "../shared/testing/capturing-logger.fake.js";
import {
  git,
  initRepository,
  sandboxGitEnv,
  sandboxGitRunner,
} from "../shared/testing/git-sandbox.builder.js";
import { removeTree } from "../shared/testing/remove-tree.builder.js";

describe("the publication a run of the release is wired with", () => {
  const cleanups: (() => Promise<void>)[] = [];

  /** The wired adapter runs git under the process environment: the user's own git
   * configuration is out of reach of every test below, which point `HOME` at an empty directory.
   * The stripped environment also drops `GIT_CONFIG_NOSYSTEM`, so the system git configuration is
   * read here, by decision. */
  beforeEach(async () => {
    const home = await mkdtemp(join(tmpdir(), "aidd-wiring-home-"));
    cleanups.push(() => removeTree(home));
    vi.stubEnv("HOME", home);
    vi.stubEnv("USERPROFILE", home);
    vi.stubEnv("XDG_CONFIG_HOME", home);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    for (const cleanup of cleanups.splice(0)) await cleanup();
  });

  function distribution() {
    return wireDistribution({
      fs: new FileAdapter(),
      http: new HttpClient(),
      tokenProvider: { resolve: async () => null },
      git: new GitAdapter(process.env),
      logger: new CapturingLogger(),
      projectRoot: "/unused",
      userConfigDir: ambientUserConfigDir,
      manifestProbes: [],
    });
  }

  /** A bare remote holding one commit, on the tag or branch `ref` names. */
  async function remoteHolding(ref: string, mode: PushMode): Promise<GitRemote> {
    const bare = await aBareRemote();
    cleanups.push(bare.dispose);
    await aGitCatalogRemote(sandboxGitRunner(bare.env)).session(bare.path, async (session) => {
      const staged = await session.stageTree({ dir: bare.path, message: "seed" });
      await session.pushRef({ commit: staged.commit, ref, mode });
    });
    return bare;
  }

  it("reaches the remote it is asked to through the redirect it is given", async () => {
    const bare = await remoteHolding("refs/tags/claude-v1.0.0", "create");
    const named = join(bare.path, "..", "never-created.git");

    await expect(
      distribution().advanceStableCatalog.execute({
        remote: named,
        redirect: { from: named, to: bare.path },
        tool: "claude",
        version: "v1.0.0",
      })
    ).resolves.toEqual({ outcome: "advanced" });
    expect(bare.refNames()).toContain("refs/heads/claude");
  });

  it("runs git without the repository a hook exports to its environment", async () => {
    const bare = await remoteHolding("refs/heads/claude", "fast-forward");
    const other = await mkdtemp(join(tmpdir(), "aidd-other-repo-"));
    cleanups.push(() => removeTree(other));
    const env = sandboxGitEnv(other);
    initRepository(other, env);
    vi.stubEnv("GIT_DIR", join(other, ".git"));

    await distribution()
      .advanceStableCatalog.execute({ remote: bare.path, tool: "claude", version: "v1.0.0" })
      .catch(() => undefined);

    expect(git(other, env, "for-each-ref", "refs/remotes").trim()).toBe("");
  });
});
