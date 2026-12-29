import { FileHash } from "../../../../shared/domain/file-hash.js";
import type { MergeFileEntry } from "../../../../shared/domain/merge.js";

// Tracked per key, not per file: framework and user each hold entries in one file.

/**
 * Each entry is a key holding the value aidd shipped. Records written before this marker hold the
 * person's keys and values too, so they are read as knowing nothing.
 */
const SHIPPED_VALUE = "shipped-value";

export interface MergeFileEntryData {
  relativePath: string;
  sectionKey: string | null;
  entries: Record<string, string>;
  ownership?: string;
}

export function toMergeFileEntryData(mergeFiles: readonly MergeFileEntry[]): MergeFileEntryData[] {
  return mergeFiles.map((m) => ({
    relativePath: m.relativePath,
    sectionKey: m.sectionKey,
    entries: Object.fromEntries(Object.entries(m.entries).map(([key, hash]) => [key, hash.value])),
    ownership: SHIPPED_VALUE,
  }));
}

export function parseMergeFileEntries(data: readonly MergeFileEntryData[]): MergeFileEntry[] {
  return data.map((m) => ({
    relativePath: m.relativePath,
    sectionKey: m.sectionKey,
    entries:
      m.ownership === SHIPPED_VALUE
        ? Object.fromEntries(
            Object.entries(m.entries).map(([key, hash]) => [key, new FileHash(hash)])
          )
        : {},
  }));
}
