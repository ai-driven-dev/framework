import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";

/** A fresh directory under the temp root, named so the stale-directory sweep reclaims it. */
export async function scratchDirectory(): Promise<{ dir: string; dispose(): Promise<void> }> {
  const dir = await mkdtemp(join(tmpdir(), "aidd-host-registration-"));
  return { dir, dispose: () => removeTree(dir) };
}
