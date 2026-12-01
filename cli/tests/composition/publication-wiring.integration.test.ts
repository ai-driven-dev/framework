import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { wireDistribution } from "../../src/composition/contexts/distribution.js";
import { GitCatalogRemoteAdapter } from "../../src/contexts/distribution/infrastructure/publish/git-catalog-remote-adapter.js";
import { FileAdapter } from "../../src/shared/infrastructure/file-adapter.js";
import { HttpClient } from "../../src/shared/infrastructure/http-client.js";
import { aBareRemote } from "../contexts/distribution/testing/git-remote.builder.js";
import { CapturingLogger } from "../shared/testing/capturing-logger.fake.js";
import { git, initRepository, sandboxGitEnv } from "../shared/testing/git-sandbox.builder.js";

describe("the publication a run of the release is wired with", () => {
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    vi.unstubAllEnvs();
    for (const cleanup of cleanups.splice(0)) await cleanup();
  });

  function distribution() {
    return wireDistribution({
      fs: new FileAdapter(),
      http: new HttpClient(),
      tokenProvider: { resolve: async () => null },
      logger: new CapturingLogger(),
      projectRoot: "/unused",
      manifestProbes: [],
    });
  }

  it("builds the use cases of a run over a git remote of its own, so a run closes only its scratch", async () => {
    const { publication } = distribution();

    const [first, second] = [publication({}), publication({})];

    expect(first.tagCatalogRelease).not.toBe(second.tagCatalogRelease);
    expect(first.advanceStableCatalog).not.toBe(second.advanceStableCatalog);
  });

  it("reaches the remote it is asked to through the redirect it is given", async () => {
    const bare = await aBareRemote();
    cleanups.push(bare.dispose);
    const seeding = new GitCatalogRemoteAdapter({ env: bare.env });
    const staged = await seeding.stageTree({ remote: bare.path, dir: bare.path, message: "seed" });
    await seeding.pushRef({
      remote: bare.path,
      commit: staged.commit,
      ref: "refs/tags/claude-v1.0.0",
      mode: "create",
    });
    await seeding.close();
    const named = join(bare.path, "..", "never-created.git");

    const { advanceStableCatalog } = distribution().publication({
      redirect: { from: named, to: bare.path },
    });

    await expect(
      advanceStableCatalog.execute({ remote: named, tool: "claude", version: "v1.0.0" })
    ).resolves.toEqual({ outcome: "advanced" });
    expect(bare.refNames()).toContain("refs/heads/claude");
  });

  it("runs git without the repository a hook exports to its environment", async () => {
    const bare = await aBareRemote();
    cleanups.push(bare.dispose);
    const seeding = new GitCatalogRemoteAdapter({ env: bare.env });
    const staged = await seeding.stageTree({ remote: bare.path, dir: bare.path, message: "seed" });
    await seeding.pushRef({
      remote: bare.path,
      commit: staged.commit,
      ref: "refs/heads/claude",
      mode: "fast-forward",
    });
    await seeding.close();
    const other = await mkdtemp(join(tmpdir(), "aidd-other-repo-"));
    cleanups.push(() => rm(other, { recursive: true, force: true }));
    const env = sandboxGitEnv(other);
    initRepository(other, env);
    vi.stubEnv("GIT_DIR", join(other, ".git"));

    await distribution()
      .publication({})
      .advanceStableCatalog.execute({ remote: bare.path, tool: "claude", version: "v1.0.0" })
      .catch(() => undefined);

    expect(git(other, env, "for-each-ref", "refs/remotes").trim()).toBe("");
  });
});
