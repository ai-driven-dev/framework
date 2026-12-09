import { stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogRemoteError } from "../../../../../src/contexts/distribution/contract/distribution.error.js";
import { git, sandboxGitRunner } from "../../../../shared/testing/git-sandbox.builder.js";
import { aFailingGit } from "../../../../shared/testing/stub-git.builder.js";
import { anAwaitedGit } from "../../testing/awaited-git.fake.js";
import { aGitCatalogRemote } from "../../testing/git-catalog-remote.builder.js";
import { aPublishSandbox, inGitConfig } from "../../testing/publish-sandbox.builder.js";

const TAG_REF = "refs/tags/claude-v1.0.0";
const REQUEST = { branch: "claude", tag: "claude-v1.0.0" };

describe("when the git adapter publishes to a bare repository", () => {
  const sandbox = aPublishSandbox();
  const { tempDir, catalogDir, remote } = sandbox;

  afterEach(sandbox.dispose);

  it("reaches the redirected remote and never the address it was named by", async () => {
    const bare = await remote();
    const named = join(await tempDir("aidd-named-remote-"), "never-created.git");
    const adapter = aGitCatalogRemote(sandboxGitRunner(bare.env));
    const dir = await catalogDir();

    const staged = await adapter.session(
      named,
      async (session) => {
        const created = await session.stageTree({ dir, message: "publish" });
        await session.pushRef({ commit: created.commit, ref: TAG_REF, mode: "create" });
        return created;
      },
      { from: named, to: bare.path }
    );

    expect(bare.refCommit(TAG_REF)).toBe(staged.commit);
  });

  it("commits as the release identity whatever identity the machine configures", async () => {
    const bare = await remote();
    const config = join(await tempDir("aidd-git-config-"), "config");
    await writeFile(config, "[user]\n\tname = Machine Owner\n\temail = owner@example.invalid\n");
    const adapter = aGitCatalogRemote(sandboxGitRunner({ ...bare.env, GIT_CONFIG_GLOBAL: config }));
    const dir = await catalogDir();

    const staged = await adapter.session(bare.path, async (session) => {
      const created = await session.stageTree({ dir, message: "publish" });
      await session.pushRef({ commit: created.commit, ref: TAG_REF, mode: "create" });
      return created;
    });

    expect(bare.authorOf(staged.commit)).toBe("AIDD Release <release@ai-driven-dev.fr>");
  });

  it("writes a Windows path into a git configuration file in a form git reads back", async () => {
    const config = join(await tempDir("aidd-git-config-"), "config");
    await writeFile(
      config,
      `[core]\n\texcludesFile = ${inGitConfig("C:\\Users\\runner\\excludes")}\n`
    );
    const bare = await remote();

    const read = git(bare.path, bare.env, "config", "--file", config, "core.excludesFile").trim();

    expect(read).toBe("C:/Users/runner/excludes");
  });

  it.skipIf(process.platform === "win32")(
    "runs git under no git variable of the process",
    async () => {
      vi.stubEnv("GIT_DIR", "/leaked");
      const stub = await aFailingGit("ambient=$GIT_DIR");
      sandbox.onDispose(async () => {
        vi.unstubAllEnvs();
      });
      sandbox.onDispose(stub.dispose);
      const adapter = aGitCatalogRemote(sandboxGitRunner(stub.env));

      await expect(
        adapter.session("/anywhere.git", (session) => session.readRefs(REQUEST))
      ).rejects.toThrow(expect.objectContaining({ detail: "ambient=" }));
    }
  );

  it("reads the configuration of the person for the remote only, and stages under none", async () => {
    const calls: { command: string | undefined; userConfig: boolean | undefined }[] = [];
    const git = anAwaitedGit(async (_cwd, args, options) => {
      calls.push({
        command: args.find((arg) => !arg.startsWith("-")),
        userConfig: options?.userConfig,
      });
      return "";
    });

    await aGitCatalogRemote(git).session("/anywhere.git", async (session) => {
      await session.readRefs(REQUEST);
      await session.pushRef({ commit: "abc", ref: TAG_REF, mode: "create" });
    });

    const asked = (command: string) => calls.find((call) => call.command === command);
    expect(asked("fetch")?.userConfig).toBe(true);
    expect(asked("push")?.userConfig).toBe(true);
    expect(asked("init")?.userConfig).toBeUndefined();
    expect(asked("for-each-ref")?.userConfig).toBeUndefined();
  });

  describe("and a session has its scratch repository", () => {
    /** A git that answers nothing and notes where the session runs it first: the scratch. */
    function scratchSeenBy(
      session: (adapter: ReturnType<typeof aGitCatalogRemote>) => Promise<unknown>
    ) {
      const cwds: string[] = [];
      const adapter = aGitCatalogRemote(
        anAwaitedGit(async (cwd) => {
          cwds.push(cwd);
          return "";
        })
      );
      return { cwds, run: () => session(adapter) };
    }

    const exists = (path: string) =>
      stat(path).then(
        () => true,
        () => false
      );

    it("while its work runs, and removes it when the work is done", async () => {
      const seen = scratchSeenBy((adapter) =>
        adapter.session("/anywhere.git", async () => exists(seen.cwds[0] ?? ""))
      );

      const during = await seen.run();

      expect([during, await exists(seen.cwds[0] ?? "")]).toEqual([true, false]);
    });

    it("and removes it when the work throws", async () => {
      const seen = scratchSeenBy((adapter) =>
        adapter.session("/anywhere.git", async () => {
          throw new Error("work failed");
        })
      );

      await seen.run().catch(() => undefined);

      expect(await exists(seen.cwds[0] ?? "")).toBe(false);
    });

    it("of its own, so a session that ends leaves the scratch of one still running", async () => {
      const seen = scratchSeenBy((adapter) =>
        adapter.session("/anywhere.git", async () => {
          await adapter.session("/anywhere.git", async () => undefined);
          return exists(seen.cwds[0] ?? "");
        })
      );

      expect(await seen.run()).toBe(true);
      expect(new Set(seen.cwds).size).toBe(2);
    });
  });

  describe("and git is run for it", () => {
    it("names the failure when git cannot be run at all", async () => {
      const adapter = aGitCatalogRemote(sandboxGitRunner({ PATH: "" }));

      await expect(
        adapter.session("/anywhere.git", (session) => session.readRefs(REQUEST))
      ).rejects.toThrow(
        expect.objectContaining({
          code: "catalog-remote",
          detail: expect.stringContaining("ENOENT"),
        })
      );
    });

    it.skipIf(process.platform === "win32")(
      "says a failure by what git printed, without the credential the remote address carried",
      async () => {
        const stub = await aFailingGit(
          "fatal: unable to access 'https://tok3n@host.invalid/m.git/'"
        );
        sandbox.onDispose(stub.dispose);
        const adapter = aGitCatalogRemote(sandboxGitRunner(stub.env));

        await expect(
          adapter.session("/anywhere.git", (session) => session.readRefs(REQUEST))
        ).rejects.toThrow(
          expect.objectContaining({
            detail: "fatal: unable to access 'https://host.invalid/m.git/'",
          })
        );
      }
    );
  });
});

describe("when the git adapter asks a remote for a tag", () => {
  const sandbox = aPublishSandbox();

  afterEach(sandbox.dispose);

  it("throws for a remote it cannot reach, never reading it as holding no tag", async () => {
    const bare = await sandbox.remote();
    const missing = join(await sandbox.tempDir("aidd-missing-remote-"), "never-created.git");

    await expect(
      aGitCatalogRemote(sandboxGitRunner(bare.env)).holdsTag(missing, "claude-v1.0.0")
    ).rejects.toThrow(CatalogRemoteError);
  });
});
