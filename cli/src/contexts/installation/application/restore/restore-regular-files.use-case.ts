import { join } from "node:path";
import type { FileHash } from "../../../../shared/domain/file-hash.js";
import { InstallationFile } from "../../../../shared/domain/installation-file.js";
import { mergesIntoFile } from "../../../../shared/domain/merge.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../shared/ports/file-writer.js";
import { driftOf } from "../../domain/drift.js";
import { planRestore, type RecordedVerdict } from "../../domain/manifest/restore-plan.js";
import type {
  DriftCollection,
  DriftDescriptor,
  RestoreDriftEntries,
} from "./restore-drift-entries.use-case.js";

interface DriftEntry {
  relativePath: string;
  content: string;
  reason: "deleted" | "modified";
}

export interface RestoreRegularFilesCommand {
  manifestFiles: ReadonlyArray<{ relativePath: string; hash: FileHash }>;
  distMap: Map<string, InstallationFile>;
  projectRoot: string;
  force: boolean;
  interactive: boolean;
  fileFilter: ((p: string) => boolean) | null;
}

export interface RestoreRegularFilesResult {
  restored: string[];
  kept: string[];
  unrestorable: string[];
  updatedFiles: InstallationFile[];
}

export class RestoreRegularFiles {
  constructor(
    private readonly fs: FileReader & FileWriter,
    private readonly drift: Pick<RestoreDriftEntries, "execute">
  ) {}

  async execute(options: RestoreRegularFilesCommand): Promise<RestoreRegularFilesResult | null> {
    const { fs } = this;
    const updatedHashMap = new Map(options.manifestFiles.map((f) => [f.relativePath, f.hash]));

    return this.drift.execute(
      {
        collectDrift: () => collectDrift(fs, options),
        restore: async (entry) => {
          const diskPath = join(options.projectRoot, entry.relativePath);
          await fs.writeFile(diskPath, entry.content);
          updatedHashMap.set(entry.relativePath, await fs.readFileHash(diskPath));
        },
        buildResult: (restored, kept, unrestorable) => ({
          restored,
          kept,
          unrestorable,
          updatedFiles: Array.from(updatedHashMap.entries()).map(
            ([relativePath, hash]) => new InstallationFile({ relativePath, content: "", hash })
          ),
        }),
      },
      options
    );
  }
}

async function collectDrift(
  fs: FileReader,
  options: RestoreRegularFilesCommand
): Promise<DriftCollection<DriftEntry>> {
  const recorded = await recordVerdicts(fs, options);
  const drift: DriftEntry[] = [];
  const unrestorable: DriftDescriptor[] = [];
  // A file the distribution merges is restored by merging, never written whole over the person's.
  const distributed = new Set(
    [...options.distMap.values()]
      .filter((f) => !mergesIntoFile(f.mergeStrategy))
      .map((f) => f.relativePath)
  );
  for (const step of planRestore(recorded, distributed)) {
    const distFile = options.distMap.get(step.relativePath);
    if (step.kind === "rewrite" && distFile) {
      drift.push({
        relativePath: step.relativePath,
        content: distFile.content,
        reason: step.reason,
      });
    } else {
      unrestorable.push({ relativePath: step.relativePath, reason: step.reason });
    }
  }
  return { drift, unrestorable };
}

async function recordVerdicts(
  fs: FileReader,
  { manifestFiles, projectRoot, fileFilter }: RestoreRegularFilesCommand
): Promise<RecordedVerdict[]> {
  const recorded: RecordedVerdict[] = [];
  for (const manifestFile of manifestFiles) {
    if (fileFilter && !fileFilter(manifestFile.relativePath)) continue;
    const diskPath = join(projectRoot, manifestFile.relativePath);
    recorded.push({
      relativePath: manifestFile.relativePath,
      verdict: (await fs.fileExists(diskPath))
        ? driftOf(manifestFile.hash.value, await fs.readFileHash(diskPath))
        : "missing",
    });
  }
  return recorded;
}
