import { join } from "node:path";
import type { InstallationFile } from "../../../../shared/domain/installation-file.js";
import {
  entriesAiddWrote,
  extractMergeEntries,
  keepsPersonsValues,
  type MergeFileEntry,
  type MergeStrategy,
  mergesIntoFile,
} from "../../../../shared/domain/merge.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import { type DriftVerdict, driftOfKeys } from "../../domain/drift.js";
import { planRestore, type RecordedVerdict } from "../../domain/manifest/restore-plan.js";
import type { FileMerger } from "../../ports/file-merger.js";
import type {
  DriftCollection,
  DriftDescriptor,
  RestoreDriftEntries,
} from "./restore-drift-entries.use-case.js";

interface MergeDriftEntry extends DriftDescriptor {
  content: string;
  mergeStrategy: MergeStrategy;
  sectionKey: string | null;
}

export interface RestoreMergeFilesCommand {
  mergeFiles: readonly MergeFileEntry[];
  distMap: Map<string, InstallationFile>;
  projectRoot: string;
  force: boolean;
  interactive: boolean;
  fileFilter: ((p: string) => boolean) | null;
}

export interface RestoreMergeFilesResult {
  restored: string[];
  kept: string[];
  unrestorable: string[];
  updatedMergeFiles: MergeFileEntry[];
}

export class RestoreMergeFiles {
  constructor(
    private readonly fs: FileReader & FileMerger,
    private readonly drift: Pick<RestoreDriftEntries, "execute">
  ) {}

  async execute(options: RestoreMergeFilesCommand): Promise<RestoreMergeFilesResult | null> {
    const { fs } = this;
    const mergeMap = new Map(options.mergeFiles.map((m) => [m.relativePath, m]));

    return this.drift.execute(
      {
        collectDrift: () => collectMergeDrift(fs, options),
        restore: (entry) =>
          applyOneMergeRestore(fs, entry, { projectRoot: options.projectRoot, mergeMap }),
        buildResult: (restored, kept, unrestorable) => ({
          restored,
          kept,
          unrestorable,
          updatedMergeFiles: [...mergeMap.values()],
        }),
      },
      options
    );
  }
}

async function collectMergeDrift(
  fs: FileReader & FileMerger,
  options: RestoreMergeFilesCommand
): Promise<DriftCollection<MergeDriftEntry>> {
  const { distMap } = options;
  const { recorded, entries } = await recordMergeVerdicts(fs, options);

  // A file no longer merge-tracked (dropped, or strategy "none") has no drift to restore.
  const distributed = new Set(
    [...distMap.values()].filter((f) => mergesIntoFile(f.mergeStrategy)).map((f) => f.relativePath)
  );
  const drift: MergeDriftEntry[] = [];
  const unrestorable: DriftDescriptor[] = [];
  for (const step of planRestore(recorded, distributed)) {
    const entry = entries.get(step.relativePath);
    const distFile = distMap.get(step.relativePath);
    if (step.kind === "rewrite" && entry && distFile) {
      drift.push({
        relativePath: step.relativePath,
        content: distFile.content,
        reason: step.reason,
        overwrites: !keepsPersonsValues(distFile.mergeStrategy),
        mergeStrategy: distFile.mergeStrategy,
        sectionKey: entry.sectionKey,
      });
    } else {
      unrestorable.push({ relativePath: step.relativePath, reason: step.reason });
    }
  }
  return { drift, unrestorable };
}

async function mergeVerdictOf(
  fs: FileReader & FileMerger,
  entry: MergeFileEntry,
  projectRoot: string
): Promise<DriftVerdict> {
  const diskPath = join(projectRoot, entry.relativePath);
  if (!(await fs.fileExists(diskPath))) return "missing";
  const diskContent = await fs.readConfigFile(diskPath);
  return driftOfKeys(entry.entries, extractMergeEntries(diskContent, entry.sectionKey, diskPath));
}

async function applyOneMergeRestore(
  fs: FileMerger & FileReader,
  entry: MergeDriftEntry,
  target: { projectRoot: string; mergeMap: Map<string, MergeFileEntry> }
): Promise<void> {
  const { projectRoot, mergeMap } = target;
  const fullPath = join(projectRoot, entry.relativePath);
  const earlier = mergeMap.get(entry.relativePath)?.entries ?? {};
  const before = (await fs.fileExists(fullPath)) ? await fs.readConfigFile(fullPath) : null;
  await fs.mergeConfigFile(fullPath, entry.content, {
    strategy: entry.mergeStrategy,
    recorded: earlier,
  });
  const merged = await fs.readConfigFile(fullPath);
  const newEntries = entriesAiddWrote(
    { merged, shipped: entry.content, before, earlier },
    { sectionKey: entry.sectionKey, path: fullPath, strategy: entry.mergeStrategy }
  );
  mergeMap.set(entry.relativePath, {
    relativePath: entry.relativePath,
    sectionKey: entry.sectionKey,
    entries: newEntries,
  });
}

async function recordMergeVerdicts(
  fs: FileReader & FileMerger,
  { mergeFiles, projectRoot, fileFilter }: RestoreMergeFilesCommand
): Promise<{ recorded: RecordedVerdict[]; entries: Map<string, MergeFileEntry> }> {
  const recorded: RecordedVerdict[] = [];
  const entries = new Map<string, MergeFileEntry>();
  for (const entry of mergeFiles) {
    if (fileFilter && !fileFilter(entry.relativePath)) continue;
    entries.set(entry.relativePath, entry);
    recorded.push({
      relativePath: entry.relativePath,
      verdict: await mergeVerdictOf(fs, entry, projectRoot),
    });
  }
  return { recorded, entries };
}
