import { dirname, join } from "node:path";
import { isMergeContentEmpty, type MergeFileEntry } from "../../../../../shared/domain/merge.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../../shared/ports/file-writer.js";
import { removeInstalled } from "../../../domain/merged-files/merge-removal.js";
import type { FileMerger } from "../../../ports/file-merger.js";
import type { ShippedSettingsSection } from "../../../ports/tool-sections.js";

type MergeFileSystem = FileReader & FileWriter & FileMerger;

/** What the install merged into a file, by path: where it ships none, the recorded keys go whole. */
export type BundledContentOf = (relativePath: string) => string | null;

/** Removes the keys the install merged into each shared file and returns how many files existed. */
export async function cleanMergeFileKeys(
  fs: MergeFileSystem,
  mergeFiles: readonly MergeFileEntry[],
  at: { projectRoot: string; bundledContentOf: BundledContentOf }
): Promise<number> {
  let count = 0;
  for (const mergeFile of mergeFiles) {
    const fullPath = join(at.projectRoot, mergeFile.relativePath);
    if (!(await fs.fileExists(fullPath))) continue;
    const left = await leftOfMergedFile(fs, fullPath, {
      mergeFile,
      bundled: at.bundledContentOf(mergeFile.relativePath),
    });
    if (left === null) await deleteMergedFile(fs, fullPath);
    else await fs.writeConfigFile(fullPath, left);
    count++;
  }
  return count;
}

/** What stays of a merged file once the install's part is out, null when nothing does. */
export async function leftOfMergedFile(
  fs: MergeFileSystem,
  fullPath: string,
  { mergeFile, bundled }: { mergeFile: MergeFileEntry; bundled: string | null }
): Promise<string | null> {
  const file = { path: fullPath, content: await fs.readConfigFile(fullPath) };
  const left = removeInstalled(file, mergeFile.sectionKey, {
    recorded: mergeFile.entries,
    bundled,
  });
  return isMergeContentEmpty(left, mergeFile.sectionKey) ? null : left;
}

export async function deleteMergedFile(fs: MergeFileSystem, fullPath: string): Promise<void> {
  await fs.deleteFile(fullPath);
  await fs.deleteEmptyDirectories(dirname(fullPath));
}

/**
 * The content an install merges into the file at `relativePath`, found by where it ships it, so a
 * section fed by a framework ref answers as one holding its content does. Null when it ships none.
 */
export function bundledSettingsAt(
  tool: ShippedSettingsSection,
  relativePath: string
): string | null {
  const writers = tool.settingsFiles().filter((s) => s.writes(relativePath));
  const asset = tool
    .configAssets()
    .find((a) => a.delivery === "section" && writers.some((s) => s.writes(a.destination)));
  if (asset === undefined) return null;
  return typeof asset.content === "string" ? asset.content : JSON.stringify(asset.content);
}
