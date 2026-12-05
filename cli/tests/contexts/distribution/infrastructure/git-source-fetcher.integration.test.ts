import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { PluginFetchError } from "../../../../src/contexts/distribution/contract/distribution.error.js";
import { GitCloner } from "../../../../src/contexts/distribution/infrastructure/git-cloner-adapter.js";
import { GitSourceFetcher } from "../../../../src/contexts/distribution/infrastructure/git-source-fetcher.js";
import { FileAdapter } from "../../../../src/shared/infrastructure/file-adapter.js";
import { GitAdapter, gitEnvironment } from "../../../../src/shared/infrastructure/git-adapter.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";

const execFileAsync = promisify(execFile);

function gitEnv(): NodeJS.ProcessEnv {
  return {
    ...gitEnvironment(process.env, { userConfig: true }),
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
  };
}

/** A bare repository holding `plugins/p.json`, plus `extraPath` when given, recorded without
 * being written so the repository can hold a name no file system accepts. */
async function remoteWith(sandbox: string, extraPath?: string): Promise<string> {
  const env = gitEnv();
  const repoPath = join(sandbox, "remote.git");
  const workPath = join(sandbox, "work");
  await execFileAsync("git", ["init", "--bare", "-b", "main", repoPath], { env });
  await mkdir(join(workPath, "plugins"), { recursive: true });
  await writeFile(join(workPath, "plugins/p.json"), "{}");
  await execFileAsync("git", ["init", "-b", "main"], { cwd: workPath, env });
  await execFileAsync("git", ["add", "."], { cwd: workPath, env });
  if (extraPath !== undefined) {
    const { stdout } = await execFileAsync("git", ["hash-object", "-w", "plugins/p.json"], {
      cwd: workPath,
      env,
    });
    await execFileAsync(
      "git",
      ["update-index", "--add", "--cacheinfo", `100644,${stdout.trim()},${extraPath}`],
      { cwd: workPath, env }
    );
  }
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workPath, env });
  await execFileAsync("git", ["push", repoPath, "main"], { cwd: workPath, env });
  return repoPath;
}

describe("a clone whose checkout fails", () => {
  const tooLongName = `docs/${"f".repeat(300)}.json`;

  it("fails and leaves nothing in the cache for the next run to reuse", async () => {
    const sandbox = await mkdtemp(join(tmpdir(), "aidd-fetcher-failed-"));
    const cacheDir = join(sandbox, "cache");
    try {
      const repoPath = await remoteWith(sandbox, tooLongName);
      const fetcher = new GitSourceFetcher(
        new FileAdapter(),
        new GitCloner(new GitAdapter(process.env))
      );

      const fetching = fetcher.fetch({ kind: "url", url: `file://${repoPath}` }, cacheDir);

      await expect(fetching).rejects.toBeInstanceOf(PluginFetchError);
      expect(existsSync(cacheDir) ? await readdir(cacheDir) : []).toEqual([]);
    } finally {
      await removeTree(sandbox);
    }
  });

  it("is cloned again when an earlier run left it behind", async () => {
    const sandbox = await mkdtemp(join(tmpdir(), "aidd-fetcher-leftover-"));
    const cacheDir = join(sandbox, "cache");
    try {
      const repoPath = await remoteWith(sandbox);
      const fetcher = new GitSourceFetcher(
        new FileAdapter(),
        new GitCloner(new GitAdapter(process.env))
      );
      const source = { kind: "url", url: `file://${repoPath}` } as const;
      const cached = await fetcher.fetch(source, cacheDir);
      await rm(join(cached, ".git", "index"));
      await removeTree(join(cached, "plugins"));

      const refetched = await fetcher.fetch(source, cacheDir);

      expect(existsSync(join(refetched, "plugins/p.json"))).toBe(true);
    } finally {
      await removeTree(sandbox);
    }
  });
});

describe("fetching a git source", () => {
  describe("git-subdir source", () => {
    it("sparse-checkouts a subdirectory from a bare repo", async () => {
      const sandbox = await mkdtemp(join(tmpdir(), "aidd-fetcher-subdir-"));
      const repoPath = join(sandbox, "remote.git");
      const workPath = join(sandbox, "work");
      const cacheDir = join(sandbox, "cache");
      try {
        const env = gitEnv();
        await mkdir(repoPath, { recursive: true });
        await execFileAsync("git", ["init", "--bare", "-b", "main", repoPath], { env });
        await mkdir(join(workPath, "plugins/my-plugin/.claude-plugin"), { recursive: true });
        await writeFile(
          join(workPath, "plugins/my-plugin/.claude-plugin/plugin.json"),
          '{ "name": "my-plugin", "version": "1.0.0" }'
        );
        await mkdir(join(workPath, "plugins/my-plugin/commands"), { recursive: true });
        await writeFile(join(workPath, "plugins/my-plugin/commands/cmd.md"), "Hi.\n");
        await execFileAsync("git", ["init", "-b", "main"], { cwd: workPath, env });
        await execFileAsync("git", ["add", "."], { cwd: workPath, env });
        await execFileAsync("git", ["commit", "-m", "init"], { cwd: workPath, env });
        await execFileAsync("git", ["push", repoPath, "main"], { cwd: workPath, env });

        const fetcher = new GitSourceFetcher(
          new FileAdapter(),
          new GitCloner(new GitAdapter(process.env))
        );
        const localPath = await fetcher.fetch(
          {
            kind: "git-subdir",
            url: `file://${repoPath}`,
            path: "plugins/my-plugin",
            ref: "main",
          },
          cacheDir
        );
        expect(existsSync(join(localPath, ".claude-plugin/plugin.json"))).toBe(true);
        expect(existsSync(join(localPath, "commands/cmd.md"))).toBe(true);
      } finally {
        await removeTree(sandbox);
      }
    });
  });
});
