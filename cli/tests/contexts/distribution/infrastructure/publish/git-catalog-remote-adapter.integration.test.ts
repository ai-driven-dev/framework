import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GitCatalogRemoteAdapter } from "../../../../../src/contexts/distribution/infrastructure/publish/git-catalog-remote-adapter.js";
import { sandboxGitRunner } from "../../../../shared/testing/git-sandbox.builder.js";
import { aFailingGit } from "../../../../shared/testing/stub-git.builder.js";
import { anAwaitedGit } from "../../testing/awaited-git.fake.js";
import { aPublishSandbox } from "../../testing/publish-sandbox.builder.js";

const TAG_REF = "refs/tags/claude-v1.0.0";
const REQUEST = { branch: "claude", tag: "claude-v1.0.0" };

describe("when the git adapter publishes to a bare repository", () => {
  const sandbox = aPublishSandbox();
  const { tempDir, catalogDir, remote } = sandbox;

  afterEach(sandbox.dispose);

  it("reaches the redirected remote and never the address it was named by", async () => {
    const bare = await remote();
    const named = join(await tempDir("aidd-named-remote-"), "never-created.git");
    const adapter = new GitCatalogRemoteAdapter(sandboxGitRunner(bare.env), {
      redirect: { from: named, to: bare.path },
    });
    const dir = await catalogDir();

    const staged = await adapter.session(named, async (session) => {
      const created = await session.stageTree({ dir, message: "publish" });
      await session.pushRef({ commit: created.commit, ref: TAG_REF, mode: "create" });
      return created;
    });

    expect(bare.refCommit(TAG_REF)).toBe(staged.commit);
  });

  it("commits as the release identity whatever identity the machine configures", async () => {
    const bare = await remote();
    const config = join(await tempDir("aidd-git-config-"), "config");
    await writeFile(config, "[user]\n\tname = Machine Owner\n\temail = owner@example.invalid\n");
    const adapter = new GitCatalogRemoteAdapter(
      sandboxGitRunner({ ...bare.env, GIT_CONFIG_GLOBAL: config })
    );
    const dir = await catalogDir();

    const staged = await adapter.session(bare.path, async (session) => {
      const created = await session.stageTree({ dir, message: "publish" });
      await session.pushRef({ commit: created.commit, ref: TAG_REF, mode: "create" });
      return created;
    });

    expect(bare.authorOf(staged.commit)).toBe("AIDD Release <release@ai-driven-dev.fr>");
  });

  it("runs git with the environment it is given", async () => {
    const bare = await remote();
    const named = join(await tempDir("aidd-named-remote-"), "never-created.git");
    const config = join(await tempDir("aidd-git-config-"), "config");
    await writeFile(config, `[url "${bare.path}"]\n\tinsteadOf = ${named}\n`);
    const adapter = new GitCatalogRemoteAdapter(
      sandboxGitRunner({ ...bare.env, GIT_CONFIG_GLOBAL: config })
    );
    const dir = await catalogDir();

    const staged = await adapter.session(named, async (session) => {
      const created = await session.stageTree({ dir, message: "publish" });
      await session.pushRef({ commit: created.commit, ref: TAG_REF, mode: "create" });
      return created;
    });

    expect(bare.refCommit(TAG_REF)).toBe(staged.commit);
  });

  it.skipIf(process.platform === "win32")(
    "tells git never to ask for a credential, whatever the environment it was given says",
    async () => {
      const stub = await aFailingGit("prompt=$GIT_TERMINAL_PROMPT");
      sandbox.onDispose(stub.dispose);
      const adapter = new GitCatalogRemoteAdapter(
        sandboxGitRunner({ ...stub.env, GIT_TERMINAL_PROMPT: "1" })
      );

      await expect(
        adapter.session("/anywhere.git", (session) => session.readRefs(REQUEST))
      ).rejects.toThrow(expect.objectContaining({ detail: "prompt=0" }));
    }
  );

  it.skipIf(process.platform === "win32")(
    "runs git under no git variable of the process, and never prompts",
    async () => {
      vi.stubEnv("GIT_DIR", "/leaked");
      const stub = await aFailingGit("ambient=$GIT_DIR prompt=$GIT_TERMINAL_PROMPT");
      sandbox.onDispose(async () => {
        vi.unstubAllEnvs();
      });
      sandbox.onDispose(stub.dispose);
      const adapter = new GitCatalogRemoteAdapter(sandboxGitRunner(stub.env));

      await expect(
        adapter.session("/anywhere.git", (session) => session.readRefs(REQUEST))
      ).rejects.toThrow(expect.objectContaining({ detail: "ambient= prompt=0" }));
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

    await new GitCatalogRemoteAdapter(git).session("/anywhere.git", async (session) => {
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
    async function scratchesOf(root: string): Promise<string[]> {
      return (await readdir(root)).filter((name) => name.startsWith("aidd-catalog-"));
    }

    it("while its work runs, and removes it when the work is done", async () => {
      const bare = await remote();
      const scratchRoot = await tempDir("aidd-scratch-root-");
      const adapter = new GitCatalogRemoteAdapter(sandboxGitRunner(bare.env), { scratchRoot });

      const during = await adapter.session(bare.path, () => scratchesOf(scratchRoot));

      expect([during.length, await scratchesOf(scratchRoot)]).toEqual([1, []]);
    });

    it("and removes it when the work throws", async () => {
      const bare = await remote();
      const scratchRoot = await tempDir("aidd-scratch-root-");
      const adapter = new GitCatalogRemoteAdapter(sandboxGitRunner(bare.env), { scratchRoot });

      await adapter
        .session(bare.path, async () => {
          throw new Error("work failed");
        })
        .catch(() => undefined);

      expect(await scratchesOf(scratchRoot)).toEqual([]);
    });

    it("of its own, so a session that ends leaves the scratch of one still running", async () => {
      const bare = await remote();
      const scratchRoot = await tempDir("aidd-scratch-root-");
      const adapter = new GitCatalogRemoteAdapter(sandboxGitRunner(bare.env), { scratchRoot });

      const [outerDuring, outerAfterInner] = await adapter.session(bare.path, async () => {
        const during = await scratchesOf(scratchRoot);
        await adapter.session(bare.path, async () => undefined);
        return [during.length, (await scratchesOf(scratchRoot)).length];
      });

      expect([outerDuring, outerAfterInner]).toEqual([1, 1]);
    });
  });
});
