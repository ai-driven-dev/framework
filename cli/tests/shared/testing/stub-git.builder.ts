import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { removeTree } from "./remove-tree.builder.js";

export interface StubGit {
  /** The environment to run with: the stub directory comes first on `PATH`, so it wins over any real git. */
  readonly env: NodeJS.ProcessEnv;
  dispose(): Promise<void>;
}

/** A `git` that is a script in a temp directory placed first on `PATH`, and fails every call with `stderr`. */
export async function aFailingGit(stderr: string): Promise<StubGit> {
  const dir = await mkdtemp(join(tmpdir(), "aidd-stub-git-"));
  await writeFile(join(dir, "git"), `#!/bin/sh\necho "${stderr}" >&2\nexit 128\n`, { mode: 0o755 });
  return {
    env: { PATH: `${dir}:/usr/bin:/bin` },
    dispose: () => removeTree(dir),
  };
}
