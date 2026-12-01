import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GitCatalogRemoteAdapter } from "../../../../../src/contexts/distribution/infrastructure/publish/git-catalog-remote-adapter.js";
import { git } from "../../../../shared/testing/git-sandbox.builder.js";
import { aBareRemote, type GitRemote } from "../../testing/git-remote.builder.js";
import { aFailingGit } from "../../testing/stub-git.builder.js";

const TAG_REF = "refs/tags/claude-v1.0.0";

describe("when the git adapter publishes to a bare repository", () => {
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  });

  async function tempDir(prefix: string): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), prefix));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    return dir;
  }

  async function catalogDir(): Promise<string> {
    const dir = await tempDir("aidd-publish-tree-");
    await mkdir(join(dir, ".claude-plugin"));
    await writeFile(join(dir, ".claude-plugin", "marketplace.json"), "{}");
    return dir;
  }

  async function remote(): Promise<GitRemote> {
    const bare = await aBareRemote();
    cleanups.push(bare.dispose);
    return bare;
  }

  it("reaches the redirected remote and never the address it was named by", async () => {
    const bare = await remote();
    const named = join(await tempDir("aidd-named-remote-"), "never-created.git");
    const adapter = new GitCatalogRemoteAdapter({
      env: bare.env,
      redirect: { from: named, to: bare.path },
    });
    cleanups.push(() => adapter.close());
    const staged = await adapter.stageTree({
      remote: named,
      dir: await catalogDir(),
      message: "publish",
    });

    await adapter.pushRef({ remote: named, commit: staged.commit, ref: TAG_REF, mode: "create" });

    expect(bare.refCommit(TAG_REF)).toBe(staged.commit);
    expect(
      (await adapter.readRefs({ remote: named, branch: "claude", tag: "claude-v1.0.0" })).release
        ?.commit
    ).toBe(staged.commit);
  });

  it("commits as the release identity whatever identity the machine configures", async () => {
    const bare = await remote();
    const config = join(await tempDir("aidd-git-config-"), "config");
    await writeFile(config, "[user]\n\tname = Machine Owner\n\temail = owner@example.invalid\n");
    const adapter = new GitCatalogRemoteAdapter({
      env: { ...bare.env, GIT_CONFIG_GLOBAL: config },
    });
    cleanups.push(() => adapter.close());

    const staged = await adapter.stageTree({
      remote: bare.path,
      dir: await catalogDir(),
      message: "publish",
    });
    await adapter.pushRef({
      remote: bare.path,
      commit: staged.commit,
      ref: TAG_REF,
      mode: "create",
    });

    expect(bare.authorOf(staged.commit)).toBe("AIDD Release <release@ai-driven-dev.fr>");
  });

  it("runs git with the environment it is given", async () => {
    const bare = await remote();
    const named = join(await tempDir("aidd-named-remote-"), "never-created.git");
    const config = join(await tempDir("aidd-git-config-"), "config");
    await writeFile(config, `[url "${bare.path}"]\n\tinsteadOf = ${named}\n`);
    const adapter = new GitCatalogRemoteAdapter({
      env: { ...bare.env, GIT_CONFIG_GLOBAL: config },
    });
    cleanups.push(() => adapter.close());
    const staged = await adapter.stageTree({
      remote: named,
      dir: await catalogDir(),
      message: "publish",
    });

    await adapter.pushRef({ remote: named, commit: staged.commit, ref: TAG_REF, mode: "create" });

    expect(bare.refCommit(TAG_REF)).toBe(staged.commit);
  });

  it("serves a second run after it was closed", async () => {
    const bare = await remote();
    const adapter = new GitCatalogRemoteAdapter({ env: bare.env });
    cleanups.push(() => adapter.close());
    const request = { remote: bare.path, branch: "claude", tag: "claude-v1.0.0" };
    await adapter.readRefs(request);
    await adapter.close();

    await expect(adapter.readRefs(request)).resolves.toEqual({});
  });

  it("builds a root commit when no parent is given and a child when one is", async () => {
    const bare = await remote();
    const adapter = new GitCatalogRemoteAdapter({ env: bare.env });
    cleanups.push(() => adapter.close());
    const request = { remote: bare.path, dir: await catalogDir(), message: "publish" };
    const root = await adapter.stageTree(request);
    await adapter.pushRef({ remote: bare.path, commit: root.commit, ref: TAG_REF, mode: "create" });

    const child = await adapter.stageTree({ ...request, parent: root.commit });
    await adapter.pushRef({
      remote: bare.path,
      commit: child.commit,
      ref: "refs/heads/claude",
      mode: "fast-forward",
    });

    expect([bare.parentsOf(root.commit), bare.parentsOf(child.commit)]).toEqual([
      [],
      [root.commit],
    ]);
  });

  it("leaves the refs of the remote as they were when a push is refused", async () => {
    const bare = await remote();
    const adapter = new GitCatalogRemoteAdapter({ env: bare.env });
    cleanups.push(() => adapter.close());
    const first = await adapter.stageTree({
      remote: bare.path,
      dir: await catalogDir(),
      message: "one",
    });
    await adapter.pushRef({
      remote: bare.path,
      commit: first.commit,
      ref: TAG_REF,
      mode: "create",
    });
    const other = await adapter.stageTree({
      remote: bare.path,
      dir: await catalogDir(),
      message: "two",
    });

    await expect(
      adapter.pushRef({ remote: bare.path, commit: other.commit, ref: TAG_REF, mode: "create" })
    ).rejects.toThrow(expect.objectContaining({ code: "catalog-ref-race" }));

    expect([bare.refNames(), bare.refCommit(TAG_REF)]).toEqual([[TAG_REF], first.commit]);
  });

  it("names a remote it cannot reach by its code", async () => {
    const bare = await remote();
    const adapter = new GitCatalogRemoteAdapter({ env: bare.env });
    cleanups.push(() => adapter.close());

    await expect(
      adapter.readRefs({
        remote: join(bare.path, "missing.git"),
        branch: "claude",
        tag: "claude-v1.0.0",
      })
    ).rejects.toThrow(expect.objectContaining({ code: "catalog-remote" }));
  });

  it("says a push to a remote that is gone is a failure of the remote, not a lost race", async () => {
    const bare = await remote();
    const adapter = new GitCatalogRemoteAdapter({ env: bare.env });
    cleanups.push(() => adapter.close());
    const gone = join(bare.path, "missing.git");
    const staged = await adapter.stageTree({
      remote: gone,
      dir: await catalogDir(),
      message: "publish",
    });

    await expect(
      adapter.pushRef({ remote: gone, commit: staged.commit, ref: TAG_REF, mode: "create" })
    ).rejects.toThrow(expect.objectContaining({ code: "catalog-remote" }));
  });

  it("names the failure when git cannot be run at all", async () => {
    const adapter = new GitCatalogRemoteAdapter({ env: { PATH: "" } });
    cleanups.push(() => adapter.close());

    await expect(
      adapter.readRefs({ remote: "/anywhere.git", branch: "claude", tag: "claude-v1.0.0" })
    ).rejects.toThrow(
      expect.objectContaining({ code: "catalog-remote", detail: expect.stringContaining("ENOENT") })
    );
  });

  it.skipIf(process.platform === "win32")(
    "says a failure without the credential the remote address carried",
    async () => {
      const stub = await aFailingGit("fatal: unable to access 'https://tok3n@host.invalid/m.git/'");
      cleanups.push(stub.dispose);
      const adapter = new GitCatalogRemoteAdapter({ env: stub.env });
      cleanups.push(() => adapter.close());

      const failure = await adapter
        .readRefs({
          remote: "https://tok3n@host.invalid/m.git",
          branch: "claude",
          tag: "claude-v1.0.0",
        })
        .catch((error: unknown) => error);

      expect(failure).toEqual(
        expect.objectContaining({ detail: "fatal: unable to access 'https://host.invalid/m.git/'" })
      );
    }
  );

  it("removes its scratch repositories when it is closed, and only then", async () => {
    const bare = await remote();
    const scratchRoot = await tempDir("aidd-scratch-root-");
    const adapter = new GitCatalogRemoteAdapter({ env: bare.env, scratchRoot });
    await adapter.readRefs({ remote: bare.path, branch: "claude", tag: "claude-v1.0.0" });
    const before = (await readdir(scratchRoot)).filter((name) => name.startsWith("aidd-catalog-"));

    await adapter.close();

    const after = await readdir(scratchRoot);
    expect([before.length, after]).toEqual([1, []]);
  });

  it("reads no configuration of the machine under the sandbox it is given", async () => {
    const owner = await tempDir("aidd-git-owner-");
    await writeFile(join(owner, ".gitconfig"), "[user]\n\tname = Machine Owner\n");
    const bare = await remote();

    const origins = git(
      bare.path,
      { ...bare.env, HOME: owner, XDG_CONFIG_HOME: owner },
      "config",
      "--list",
      "--show-origin"
    )
      .split("\n")
      .filter(Boolean)
      .map((line) => line.split("\t")[0]);

    expect(new Set(origins)).toEqual(new Set(["file:config", "command line:"]));
  });

  it("never asks for a credential when the remote demands one", async () => {
    const bare = await remote();
    const server = createServer((_request, response) => {
      response.writeHead(401, { "WWW-Authenticate": 'Basic realm="catalog"' }).end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    cleanups.push(() => new Promise((resolve) => server.close(() => resolve())));
    const address = server.address();
    const port = typeof address === "object" && address !== null ? address.port : 0;
    const adapter = new GitCatalogRemoteAdapter({
      env: { ...bare.env, GIT_TERMINAL_PROMPT: "1", LC_ALL: "C" },
    });
    cleanups.push(() => adapter.close());

    const failure = await adapter
      .readRefs({
        remote: `http://127.0.0.1:${port}/m.git`,
        branch: "claude",
        tag: "claude-v1.0.0",
      })
      .catch((error: unknown) => error);

    expect(failure).toEqual(
      expect.objectContaining({ detail: expect.stringContaining("terminal prompts disabled") })
    );
  });
});
