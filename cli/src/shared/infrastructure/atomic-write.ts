import { randomBytes } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";

/** A temporary sibling then `rename`: a concurrent reader never sees a half-written file, and a crash orphans the temporary rather than truncating the real one. */
export async function atomicWriteFile(path: string, content: string): Promise<void> {
  const tmpPath = `${path}.${randomBytes(6).toString("hex")}.tmp`;
  await writeFile(tmpPath, content, { flag: "wx" });
  await rename(tmpPath, path);
}
