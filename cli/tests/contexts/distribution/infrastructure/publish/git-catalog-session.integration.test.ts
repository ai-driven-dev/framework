import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GitCatalogRemoteAdapter } from "../../../../../src/contexts/distribution/infrastructure/publish/git-catalog-remote-adapter.js";
import { sandboxGitRunner } from "../../../../shared/testing/git-sandbox.builder.js";
import { aPublishSandbox, inGitConfig } from "../../testing/publish-sandbox.builder.js";

const TAG_REF = "refs/tags/claude-v1.0.0";
const REQUEST = { branch: "claude", tag: "claude-v1.0.0" };

describe("when a git session works on a bare repository", () => {
  const sandbox = aPublishSandbox();
  const { tempDir, catalogDir, remote } = sandbox;

  afterEach(sandbox.dispose);

  it("leaves the refs of the remote as they were when a push is refused", async () => {
    const bare = await remote();
    const adapter = new GitCatalogRemoteAdapter(sandboxGitRunner(bare.env));
    const dir = await catalogDir();

    const first = await adapter.session(bare.path, async (session) => {
      const one = await session.stageTree({ dir, message: "one" });
      await session.pushRef({ commit: one.commit, ref: TAG_REF, mode: "create" });
      const two = await session.stageTree({ dir, message: "two" });
      await expect(
        session.pushRef({ commit: two.commit, ref: TAG_REF, mode: "create" })
      ).rejects.toThrow(expect.objectContaining({ code: "catalog-ref-race" }));
      return one;
    });

    expect([bare.refNames(), bare.refCommit(TAG_REF)]).toEqual([[TAG_REF], first.commit]);
  });

  it("names a remote it cannot reach by its code", async () => {
    const bare = await remote();
    const adapter = new GitCatalogRemoteAdapter(sandboxGitRunner(bare.env));

    await expect(
      adapter.session(join(bare.path, "missing.git"), (session) => session.readRefs(REQUEST))
    ).rejects.toThrow(expect.objectContaining({ code: "catalog-remote" }));
  });

  it("says a push to a remote that is gone is a failure of the remote, not a lost race", async () => {
    const bare = await remote();
    const adapter = new GitCatalogRemoteAdapter(sandboxGitRunner(bare.env));
    const dir = await catalogDir();

    await expect(
      adapter.session(join(bare.path, "missing.git"), async (session) => {
        const staged = await session.stageTree({ dir, message: "publish" });
        await session.pushRef({ commit: staged.commit, ref: TAG_REF, mode: "create" });
      })
    ).rejects.toThrow(expect.objectContaining({ code: "catalog-remote" }));
  });

  it("stages every file of the catalog, whatever ignore rule the machine or the catalog holds", async () => {
    const bare = await remote();
    const config = join(await tempDir("aidd-git-config-"), "config");
    const excludes = join(await tempDir("aidd-git-excludes-"), "excludes");
    await writeFile(excludes, "*.log\n");
    await writeFile(config, `[core]\n\texcludesFile = ${inGitConfig(excludes)}\n`);
    const dir = await catalogDir();
    await writeFile(join(dir, "run.log"), "kept");
    await writeFile(join(dir, ".gitignore"), "ignored.txt\n");
    await writeFile(join(dir, "ignored.txt"), "kept");
    const adapter = new GitCatalogRemoteAdapter(
      sandboxGitRunner({ ...bare.env, GIT_CONFIG_GLOBAL: config })
    );

    const staged = await adapter.session(bare.path, async (session) => {
      const created = await session.stageTree({ dir, message: "publish" });
      await session.pushRef({ commit: created.commit, ref: TAG_REF, mode: "create" });
      return created;
    });

    expect(bare.filesOf(staged.commit).sort()).toEqual([
      ".claude-plugin/marketplace.json",
      ".gitignore",
      "ignored.txt",
      "run.log",
    ]);
  });
});
