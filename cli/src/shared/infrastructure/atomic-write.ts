import { randomBytes } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";

/** Temporary sibling then `rename`: no half-written file is seen; a crash orphans the temporary. */
export async function atomicWriteFile(path: string, content: string): Promise<void> {
  const tmpPath = `${path}.${randomBytes(6).toString("hex")}.tmp`;
  await writeFile(tmpPath, content, { flag: "wx" });
  await rename(tmpPath, path);
}
