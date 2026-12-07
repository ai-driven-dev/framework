import { dirname, join } from "node:path";
import { isMergeContentEmpty, type MergeFileEntry } from "../../../../../shared/domain/merge.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../../shared/ports/file-writer.js";
import { removeBundledFromJson, removeEntriesFromJson } from "../../../domain/merge-removal.js";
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
  const keys = Object.keys(mergeFile.entries);
  if (bundled === null && keys.length === 0) return null;
  const file = { path: fullPath, content: await fs.readConfigFile(fullPath) };
  const left =
    bundled === null
      ? removeEntriesFromJson(file, mergeFile.sectionKey, keys)
      : removeBundledFromJson(file, mergeFile.sectionKey, bundled);
  return isMergeContentEmpty(left, mergeFile.sectionKey) ? null : left;
}

export async function deleteMergedFile(fs: MergeFileSystem, fullPath: string): Promise<void> {
  await fs.deleteFile(fullPath);
  await fs.deleteEmptyDirectories(dirname(fullPath));
}

/** The content an install merges into the file at `relativePath`, null when it ships none there. */
export function bundledSettingsAt(
  tool: ShippedSettingsSection,
  relativePath: string
): string | null {
  const settings = tool.settingsFiles().find((s) => s.writes(relativePath));
  return settings?.resolveStaticContent((name) => tool.configAsset(name)?.content ?? "{}") ?? null;
}
