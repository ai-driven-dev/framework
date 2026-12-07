import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GitAdapter } from "../../../src/shared/infrastructure/git-adapter.js";
import { removeTree } from "../testing/remove-tree.builder.js";
import { aFailingGit } from "../testing/stub-git.builder.js";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "aidd-git-adapter-"));
});
afterEach(async () => {
  await removeTree(dir);
});

const git = new GitAdapter(process.env);

describe("running git, waiting for it", () => {
  it("returns its output and a status of zero", () => {
    const run = git.runSync(dir, ["--version"]);

    expect(run.status).toBe(0);
    expect(run.stdout).toMatch(/^git version /);
  });

  it("returns a failure as a status, not as a throw", () => {
    const run = git.runSync(dir, ["rev-parse", "--show-toplevel"]);

    expect(run.status).toBe(128);
    expect(run.stdout).toBe("");
  });

  it("takes each argument as it is: no shell reads them", () => {
    const run = git.runSync(dir, ["config", "--get", "a.b;echo owned"]);

    expect(run.stdout).not.toContain("owned");
  });

  it("throws, naming the directory, when git cannot be started there", () => {
    expect(() => git.runSync(join(dir, "missing"), ["--version"])).toThrow(
      `git could not be run in ${join(dir, "missing")}: `
    );
  });

  it("reads the repository it is in, whatever git variable the process carries", async () => {
    const elsewhere = await mkdtemp(join(tmpdir(), "aidd-git-elsewhere-"));
    try {
      git.runSync(elsewhere, ["init", "-q"]);
      const leaking = new GitAdapter({ ...process.env, GIT_DIR: join(elsewhere, ".git") });

      expect(leaking.runSync(dir, ["rev-parse", "--show-toplevel"]).status).toBe(128);
    } finally {
      await removeTree(elsewhere);
    }
  });

  it("reads the configuration of the person only when asked to", async () => {
    await writeFile(join(dir, ".gitconfig"), "[user]\n\tname = Ada Example\n");
    const person = new GitAdapter({
      PATH: process.env.PATH,
      HOME: dir,
      USERPROFILE: dir,
      XDG_CONFIG_HOME: dir,
    });
    const read = ["config", "--get", "user.name"];

    expect(person.runSync(dir, read, { userConfig: true }).stdout.trim()).toBe("Ada Example");
    expect(person.runSync(dir, read).stdout).toBe("");
  });
});

describe("running git in a repository, with attributes of the machine around", () => {
  it("reads those attributes only when asked to", async () => {
    await mkdir(join(dir, "git"), { recursive: true });
    await writeFile(join(dir, "git", "attributes"), "*.txt text\n");
    const person = new GitAdapter({
      PATH: process.env.PATH,
      HOME: dir,
      USERPROFILE: dir,
      XDG_CONFIG_HOME: dir,
    });
    person.runSync(dir, ["init", "-q"]);
    const attribute = ["check-attr", "text", "--", "a.txt"];

    expect(person.runSync(dir, attribute, { userConfig: true }).stdout).toContain("text: set");
    expect(person.runSync(dir, attribute).stdout).toContain("text: unspecified");
  });
});

describe("running git, without waiting for it", () => {
  it("answers what git printed, without its trailing newline", async () => {
    await expect(git.run(dir, ["--version"])).resolves.toMatch(/^git version \S+$/);
  });

  it("names the failure when git cannot be run at all", async () => {
    await expect(git.run(dir, ["--version"], { env: { PATH: "" } })).rejects.toThrow("ENOENT");
  });

  it.skipIf(process.platform === "win32")("says a failure by what git printed", async () => {
    const stub = await aFailingGit("fatal: unable to reach it");
    try {
      await expect(git.run(dir, ["fetch"], { env: stub.env })).rejects.toThrow(
        "fatal: unable to reach it"
      );
    } finally {
      await stub.dispose();
    }
  });
});
