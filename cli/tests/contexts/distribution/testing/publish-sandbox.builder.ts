import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";
import { aBareRemote, type GitRemote } from "./git-remote.builder.js";

/** The temporary directories and bare remotes of one test, removed together. */
export function aPublishSandbox() {
  const cleanups: (() => Promise<void>)[] = [];
  const tempDir = async (prefix: string): Promise<string> => {
    const dir = await mkdtemp(join(tmpdir(), prefix));
    cleanups.push(() => removeTree(dir));
    return dir;
  };
  return {
    tempDir,
    /** A directory holding the one file of a catalog. */
    catalogDir: async (): Promise<string> => {
      const dir = await tempDir("aidd-publish-tree-");
      await mkdir(join(dir, ".claude-plugin"));
      await writeFile(join(dir, ".claude-plugin", "marketplace.json"), "{}");
      return dir;
    },
    remote: async (): Promise<GitRemote> => {
      const bare = await aBareRemote();
      cleanups.push(bare.dispose);
      return bare;
    },
    /** Runs `cleanup` with the rest, when the test is done. */
    onDispose: (cleanup: () => Promise<void>): void => {
      cleanups.push(cleanup);
    },
    dispose: async (): Promise<void> => {
      for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
    },
  };
}

/** A path as a git configuration file reads it: a backslash starts an escape there, so a Windows
 * path is written with forward slashes, which git takes on every platform. */
export function inGitConfig(path: string): string {
  return path.replaceAll("\\", "/");
}
