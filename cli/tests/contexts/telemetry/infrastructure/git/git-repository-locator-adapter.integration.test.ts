import {
  appendFile,
  chmod,
  mkdir,
  mkdtemp,
  realpath,
  rename,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sameClone } from "../../../../../src/contexts/telemetry/domain/consent/clone-identity.js";
import { GitRepositoryLocatorAdapter } from "../../../../../src/contexts/telemetry/infrastructure/git/git-repository-locator-adapter.js";
import {
  git,
  initRepository,
  sandboxGitEnv,
  sandboxGitRunner,
} from "../../../../shared/testing/git-sandbox.builder.js";
import { removeTree } from "../../../../shared/testing/remove-tree.builder.js";

let base: string;
let env: NodeJS.ProcessEnv;
let locator: GitRepositoryLocatorAdapter;

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), "aidd-locator-")));
  env = sandboxGitEnv(base);
  locator = new GitRepositoryLocatorAdapter(sandboxGitRunner(env));
});
afterEach(async () => {
  await removeTree(base);
});

describe("locating a working directory", () => {
  it("finds the root of the repository from anywhere inside it", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env, { remote: "git@github.com:acme/widgets.git" });
    await mkdir(join(repo, "src", "deep"), { recursive: true });
    const located = await locator.locate(join(repo, "src", "deep"));
    expect(located).toMatchObject({
      status: "repository",
      root: repo,
      mainRoot: repo,
      remote: "git@github.com:acme/widgets.git",
    });
  });

  it("reads the root commit of a repository with no origin", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env);
    const sha = git(repo, env, "rev-parse", "HEAD").trim();
    expect(await locator.locate(repo)).toMatchObject({
      status: "repository",
      remote: null,
      rootCommit: sha,
    });
  });

  it("takes the lowest root commit when the history has several", async () => {
    const repo = join(base, "repo");
    const on = (day: string) => ({ ...env, GIT_AUTHOR_DATE: day, GIT_COMMITTER_DATE: day });
    initRepository(repo, on("2026-01-01T00:00:00Z"));
    const later = on("2026-01-02T00:00:00Z");
    git(repo, later, "checkout", "-q", "--orphan", "other");
    git(repo, later, "commit", "-q", "--allow-empty", "-m", "the other history");
    git(repo, later, "checkout", "-q", "main");
    git(repo, later, "merge", "-q", "--allow-unrelated-histories", "-m", "join", "other");
    const roots = git(repo, env, "rev-list", "--max-parents=0", "HEAD").split("\n").filter(Boolean);
    // Dated so that git lists first the root that is not the lowest.
    expect(roots).toHaveLength(2);
    expect(roots[0]).not.toBe([...roots].sort()[0]);
    const located = await locator.locate(repo);
    expect(located).toMatchObject({ rootCommit: [...roots].sort()[0] });
  });

  it("resolves a linked worktree to the main working tree's repository", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env, { remote: "https://github.com/acme/widgets.git" });
    const linked = join(base, "linked");
    git(repo, env, "worktree", "add", "-q", "-b", "wt", linked);
    const main = await locator.locate(repo);
    const worktree = await locator.locate(linked);
    expect(worktree).toMatchObject({
      remote: "https://github.com/acme/widgets.git",
      rootCommit: main.status === "repository" ? main.rootCommit : "unreachable",
    });
  });

  it("names the clone by the common git dir, from the main tree or a linked one", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env);
    const linked = join(base, "linked");
    git(repo, env, "worktree", "add", "-q", "-b", "wt", linked);
    const clone = join(repo, ".git");
    expect(await locator.locate(repo)).toMatchObject({ clone: { path: clone } });
    expect(await locator.locate(linked)).toMatchObject({ clone: { path: clone } });
  });

  it("identifies the clone by the directory it really is, the same from every working tree", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env);
    const linked = join(base, "linked");
    git(repo, env, "worktree", "add", "-q", "-b", "wt", linked);
    const main = await locator.locate(repo);
    const other = await locator.locate(linked);
    if (main.status !== "repository" || other.status !== "repository") throw new Error("lost");
    expect(main.clone).toEqual(other.clone);
    expect(main.clone).toMatchObject({
      dev: expect.stringMatching(/^\d+$/u),
      ino: expect.stringMatching(/^[1-9]\d*$/u),
    });
  });

  it("tells a clone made at the same path from the one that was there", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env);
    const before = await locator.locate(repo);
    // Moved aside, not deleted: the file system may give a deleted directory's inode to the next.
    await rename(repo, `${repo}.old`);
    initRepository(repo, env);
    const after = await locator.locate(repo);
    if (before.status !== "repository" || after.status !== "repository") throw new Error("lost");
    expect(after.clone?.path).toBe(before.clone?.path);
    if (!before.clone || !after.clone) throw new Error("lost its clone");
    expect(sameClone(before.clone, after.clone)).toBe(false);
  });

  it("has no clone, rather than a guess, when the file system gives the git dir no identity", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env);
    const blind = new GitRepositoryLocatorAdapter(
      sandboxGitRunner(env),
      async () => "unidentified"
    );
    expect(await blind.locate(repo)).toMatchObject({ status: "repository", clone: null });
  });

  it("cannot read a repository whose git dir cannot be identified at all", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env);
    const failing = new GitRepositoryLocatorAdapter(sandboxGitRunner(env), () =>
      Promise.reject(new Error("EIO"))
    );
    expect(await failing.locate(repo)).toEqual({ status: "unreadable" });
  });

  it("keeps a worktree of a bare repository as its own main working tree", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env);
    const bare = join(base, "bare.git");
    git(base, env, "clone", "-q", "--bare", repo, bare);
    const linked = join(base, "linked");
    git(bare, env, "worktree", "add", "-q", linked, "main");
    expect(await locator.locate(linked)).toMatchObject({
      status: "repository",
      root: linked,
      mainRoot: linked,
    });
  });

  it.skipIf(process.platform === "win32")(
    "is unreadable, never a failure, for a directory it cannot resolve for a reason other than absence",
    async () => {
      const loop = join(base, "loop");
      await symlink(loop, loop);
      expect(await locator.locate(loop)).toEqual({ status: "unreadable" });
    }
  );

  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "is unreadable for a directory inside a folder nobody may look into",
    async () => {
      const repo = join(base, "shut", "repo");
      initRepository(repo, env);
      await chmod(join(base, "shut"), 0o000);
      try {
        expect(await locator.locate(repo)).toEqual({ status: "unreadable" });
      } finally {
        await chmod(join(base, "shut"), 0o755);
      }
    }
  );

  it("is unreadable, not outside any repository, where the repository's config cannot be parsed", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env);
    await mkdir(join(repo, "src"));
    await appendFile(join(repo, ".git", "config"), "[broken\n");
    expect(await locator.locate(repo)).toEqual({ status: "unreadable" });
    expect(await locator.locate(join(repo, "src"))).toEqual({ status: "unreadable" });
  });

  it("is outside the git directory itself, which has no working tree", async () => {
    const repo = join(base, "repo");
    initRepository(repo, env);
    expect(await locator.locate(join(repo, ".git"))).toEqual({ status: "outside-repository" });
  });

  it("is gone for a path that runs through a file", async () => {
    await writeFile(join(base, "file"), "x");
    expect(await locator.locate(join(base, "file", "child"))).toEqual({ status: "gone" });
  });

  it.skipIf(process.platform === "win32")(
    "sees through a symlinked path to the real root",
    async () => {
      const repo = join(base, "repo");
      initRepository(repo, env);
      await symlink(repo, join(base, "link"));
      expect(await locator.locate(join(base, "link"))).toMatchObject({
        status: "repository",
        root: repo,
      });
    }
  );
});
