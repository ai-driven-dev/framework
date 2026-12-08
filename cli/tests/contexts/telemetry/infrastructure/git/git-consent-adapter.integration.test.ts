import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CloneIdentity } from "../../../../../src/contexts/telemetry/domain/consent/clone-identity.js";
import { GitConsentAdapter } from "../../../../../src/contexts/telemetry/infrastructure/git/git-consent-adapter.js";
import { readCloneIdentity } from "../../../../../src/contexts/telemetry/infrastructure/storage/consent/clone-identity-reader.js";
import {
  git,
  initRepository,
  sandboxGitEnv,
  sandboxGitRunner,
} from "../../../../shared/testing/git-sandbox.builder.js";
import { removeTree } from "../../../../shared/testing/remove-tree.builder.js";

let root: string;
let repo: string;
let env: NodeJS.ProcessEnv;
let consent: GitConsentAdapter;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "aidd-git-consent-"));
  env = sandboxGitEnv(root);
  repo = join(root, "repo");
  initRepository(repo, env);
  consent = new GitConsentAdapter(sandboxGitRunner(env));
});
afterEach(async () => {
  await removeTree(root);
});

describe("a clone's consent in its git config", () => {
  it("is written to the repository's own config", async () => {
    await consent.set(repo, "2");
    expect(git(repo, env, "config", "--local", "--get", "aidd.telemetry").trim()).toBe("2");
  });

  it("is seen by a linked worktree, which shares the clone's config", async () => {
    await consent.set(repo, "2");
    const linked = join(root, "linked");
    git(repo, env, "worktree", "add", "-q", "-b", "feat/y", linked);
    expect(await consent.read(linked)).toEqual({ kind: "value", value: "2" });
  });

  it("is not read from a committed .aidd/config.json", async () => {
    await mkdir(join(repo, ".aidd"));
    await writeFile(
      join(repo, ".aidd", "config.json"),
      '{"telemetry":{"enabled":true,"version":2}}'
    );
    git(repo, env, "add", ".");
    git(repo, env, "commit", "-q", "-m", "config");
    expect(await consent.read(repo)).toEqual({ kind: "value", value: null });
  });

  it("is not read from the user's global git config", async () => {
    const globalConfig = join(root, "global-gitconfig");
    await writeFile(globalConfig, "[aidd]\n\ttelemetry = 2\n");
    const withGlobal = { ...env, GIT_CONFIG_GLOBAL: globalConfig };
    expect(git(repo, withGlobal, "config", "--get", "aidd.telemetry").trim()).toBe("2");
    expect(await new GitConsentAdapter(sandboxGitRunner(withGlobal)).read(repo)).toEqual({
      kind: "value",
      value: null,
    });
  });

  it("drops only the final newline of a value", async () => {
    await consent.set(repo, "a\nb");
    expect(await consent.read(repo)).toEqual({ kind: "value", value: "a\nb" });
  });

  it("fails to set a value where git cannot write", async () => {
    const plain = join(root, "plain");
    await mkdir(plain);
    await expect(consent.set(plain, "2")).rejects.toThrow(/aidd\.telemetry could not be set/);
  });

  describe("read from the clone itself", () => {
    const identityOf = async (path: string): Promise<CloneIdentity> => {
      const found = await readCloneIdentity(path);
      if (typeof found === "string" || found === null) throw new Error(`no identity for ${path}`);
      return found;
    };

    it("is the key of the common git dir, whether or not a working tree of it exists", async () => {
      const clone = await identityOf(join(repo, ".git"));
      expect(await consent.readClone(clone)).toEqual({ kind: "value", value: null });
      await consent.set(repo, "2");
      const linked = join(root, "linked");
      git(repo, env, "worktree", "add", "-q", "-b", "feat/y", linked);
      await removeTree(linked);
      expect(await consent.readClone(clone)).toEqual({ kind: "value", value: "2" });
      await consent.set(repo, "off");
      expect(await consent.readClone(clone)).toEqual({ kind: "value", value: "off" });
    });

    it.each([
      ["device", { dev: "0" }],
      ["inode", { ino: "1" }],
      ["birth time", { birthtimeMs: 1 }],
    ])("is replaced when the %s is not the clone's", async (_name, change) => {
      const clone = await identityOf(join(repo, ".git"));
      expect(await consent.readClone({ ...clone, ...change })).toEqual({ kind: "replaced" });
    });

    it("is unreadable, and not gone, when the file system can no longer identify the path", async () => {
      const clone = await identityOf(join(repo, ".git"));
      const blind = new GitConsentAdapter(sandboxGitRunner(env), async () => "unidentified");
      expect(await blind.readClone(clone)).toEqual({ kind: "unreadable" });
    });

    it("is not read from the user's global git config", async () => {
      const clone = await identityOf(join(repo, ".git"));
      const globalConfig = join(root, "global-gitconfig");
      await writeFile(globalConfig, "[aidd]\n\ttelemetry = 2\n");
      const withGlobal = { ...env, GIT_CONFIG_GLOBAL: globalConfig };
      expect(await new GitConsentAdapter(sandboxGitRunner(withGlobal)).readClone(clone)).toEqual({
        kind: "value",
        value: null,
      });
    });
  });
});
