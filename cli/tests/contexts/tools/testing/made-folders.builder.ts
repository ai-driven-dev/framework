/**
 * The temporary folders a test makes, each removed once the test ends.
 */

import { mkdtemp, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";

const made: string[] = [];

/** By its real path, so a path the code under test resolves compares equal to it. */
export async function madeFolder(prefix: string): Promise<string> {
  const folder = await realpath(await mkdtemp(join(tmpdir(), prefix)));
  made.push(folder);
  return folder;
}

/** A hook may hold a folder past the test end: ENOTEMPTY, EBUSY on Windows, both observed. */
export async function removeMadeFolders(): Promise<void> {
  await Promise.all(made.splice(0).map((folder) => removeTree(folder)));
}
