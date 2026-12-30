import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { serveGitCatalog } from "../../../../scripts/host-git-catalog.mjs";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";

let work: string;
let stop: (() => void) | undefined;

beforeEach(async () => {
  work = await mkdtemp(join(tmpdir(), "aidd-host-git-catalog-"));
});

afterEach(async () => {
  stop?.();
  stop = undefined;
  await removeTree(work);
});

/** `git`, as a host's own would run it: over HTTP, in a home of its own. */
function git(args: string[]) {
  const run = spawnSync("git", args, {
    encoding: "utf-8",
    env: { PATH: process.env.PATH ?? "", HOME: work, GIT_CONFIG_NOSYSTEM: "1" },
  });
  if (run.status !== 0) throw new Error(run.stderr);
  return run.stdout;
}

describe.skipIf(process.platform === "win32")("the Git catalog a recording installs from", () => {
  it("serves one tagged release per version over smart HTTP, whose tip is the last", async () => {
    const catalog = serveGitCatalog({
      work,
      writeRelease: (dir, version) => writeFileSync(join(dir, "release"), version),
    });
    stop = catalog.stop;

    expect(
      git(["ls-remote", "--tags", catalog.url])
        .split("\n")
        .filter(Boolean)
        .map((line) => line.split("\t")[1])
    ).toStrictEqual(["refs/tags/v1.0.0", "refs/tags/v2.0.0"]);
    git(["clone", "-q", "--branch", "v1.0.0", catalog.url, join(work, "pinned")]);
    git(["clone", "-q", catalog.url, join(work, "tip")]);
    expect(await readFile(join(work, "pinned", "release"), "utf-8")).toBe("1.0.0");
    expect(await readFile(join(work, "tip", "release"), "utf-8")).toBe("2.0.0");
  });
});
