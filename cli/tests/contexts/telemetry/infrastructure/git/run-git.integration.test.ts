import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runGit } from "../../../../../src/contexts/telemetry/infrastructure/git/run-git.js";
import { GitAdapter } from "../../../../../src/shared/infrastructure/git-adapter.js";

let home: string;
beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "aidd-run-git-"));
});
afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

describe("running git in a repository of the person's", () => {
  it("reads the configuration of the person: an identity, an insteadOf", async () => {
    await writeFile(join(home, ".gitconfig"), "[user]\n\tname = Ada Example\n");
    const git = new GitAdapter({
      PATH: process.env.PATH,
      HOME: home,
      USERPROFILE: home,
      XDG_CONFIG_HOME: home,
    });

    const run = runGit(git, home, ["config", "--get", "user.name"]);

    expect(run.stdout.trim()).toBe("Ada Example");
  });
});
