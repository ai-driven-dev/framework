import { dirname, join } from "node:path";
import { isMergeContentEmpty, type MergeFileEntry } from "../../../../../shared/domain/merge.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../../shared/ports/file-writer.js";
import {
  type JsonFile,
  removeBundledFromJson,
  removeEntriesFromJson,
} from "../../../domain/merge-removal.js";
import type { ShippedSettingsSection } from "../../../ports/tool-sections.js";

type MergeFileSystem = FileReader & FileWriter;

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
    await applyMergeFileCleaning(fs, fullPath, {
      mergeFile,
      bundled: at.bundledContentOf(mergeFile.relativePath),
    });
    count++;
  }
  return count;
}

async function applyMergeFileCleaning(
  fs: MergeFileSystem,
  fullPath: string,
  { mergeFile, bundled }: { mergeFile: MergeFileEntry; bundled: string | null }
): Promise<void> {
  const keys = Object.keys(mergeFile.entries);
  const cleaned =
    keys.length === 0
      ? null
      : stripped({ path: fullPath, content: await fs.readFile(fullPath) }, mergeFile, bundled);
  if (cleaned === null || isMergeContentEmpty(cleaned, mergeFile.sectionKey)) {
    await fs.deleteFile(fullPath);
    await fs.deleteEmptyDirectories(dirname(fullPath));
    return;
  }
  await fs.writeFile(fullPath, cleaned);
}

function stripped(file: JsonFile, mergeFile: MergeFileEntry, bundled: string | null): string {
  return bundled === null
    ? removeEntriesFromJson(file, mergeFile.sectionKey, Object.keys(mergeFile.entries))
    : removeBundledFromJson(file, mergeFile.sectionKey, bundled);
}

/** The content an install merges into the file at `relativePath`, null when it ships none there. */
export function bundledSettingsAt(
  tool: ShippedSettingsSection,
  relativePath: string
): string | null {
  const settings = tool.settingsFiles().find((s) => s.writes(relativePath));
  return settings?.resolveStaticContent((name) => tool.configAsset(name)?.content ?? "{}") ?? null;
}
