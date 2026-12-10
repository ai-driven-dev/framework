import { join } from "node:path";
import { type MergeFileEntry, readMergeEntries } from "../../../../shared/domain/merge.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { DoctorIssue } from "../../contract/doctor-issue.js";
import { type DriftVerdict, driftOf } from "../../domain/drift.js";
import type { FileMerger } from "../../ports/file-merger.js";
import type { ManifestRepository } from "../../ports/manifest-repository.js";
import type { SettingsOwnershipSection } from "../../ports/tool-sections.js";
import { requireManifest } from "../shared/require-manifest.js";
import type { InstallationScope } from "./installation-scope.js";

export type CheckMergeFilesRequest = InstallationScope;

export class CheckMergeFiles {
  constructor(
    private readonly manifestRepo: Pick<ManifestRepository, "load">,
    private readonly fs: FileReader & FileMerger,
    private readonly tools: { profile(toolId: string): SettingsOwnershipSection }
  ) {}

  async execute(command: CheckMergeFilesRequest): Promise<DoctorIssue[]> {
    const { projectRoot, allowedIds } = command;
    const manifest = await requireManifest(this.manifestRepo);
    const issues: DoctorIssue[] = [];
    for (const toolId of manifest.getInstalledToolIds()) {
      if (allowedIds && !allowedIds.has(toolId)) continue;
      for (const mergeFile of manifest.getMergeFiles(toolId)) {
        const keepsTheirs = this.tools
          .profile(toolId)
          .settingsFiles()
          .some(
            (section) => section.writes(mergeFile.relativePath) && section.keepsPersonsValues()
          );
        issues.push(...(await this.checkOneMergeFile(mergeFile, { projectRoot, keepsTheirs })));
      }
    }
    return issues;
  }

  private async checkOneMergeFile(
    mergeFile: MergeFileEntry,
    { projectRoot, keepsTheirs }: { projectRoot: string; keepsTheirs: boolean }
  ): Promise<DoctorIssue[]> {
    const fullPath = join(projectRoot, mergeFile.relativePath);
    if (!(await this.fs.fileExists(fullPath))) {
      return [
        {
          severity: "error",
          message: `Missing merge file: ${mergeFile.relativePath}`,
          fix: { code: "sync-force", effect: "reinstall-files" },
        },
      ];
    }
    return this.compareKeys(mergeFile, { fullPath, keepsTheirs });
  }

  /** A value the person changed in a file that keeps theirs is theirs, not drift. */
  private async compareKeys(
    mergeFile: MergeFileEntry,
    { fullPath, keepsTheirs }: { fullPath: string; keepsTheirs: boolean }
  ): Promise<DoctorIssue[]> {
    const config = await this.fs.inspectConfigFile(fullPath);
    const read = config.ok ? readMergeEntries(config.json, mergeFile.sectionKey) : config;
    if (!read.ok) {
      return [
        {
          severity: "error",
          message: `Unparseable merge file: ${mergeFile.relativePath}: ${read.reason}`,
          fix: "Repair this file, then run sync again.",
        },
      ];
    }
    return Object.entries(mergeFile.entries).flatMap(([key, manifestHash]) =>
      keyIssue(mergeFile.relativePath, key, {
        verdict: driftOf(manifestHash.value, read.entries[key] ?? null),
        keepsTheirs,
      })
    );
  }
}

function keyIssue(
  relativePath: string,
  key: string,
  { verdict, keepsTheirs }: { verdict: DriftVerdict; keepsTheirs: boolean }
): DoctorIssue[] {
  if (verdict === "missing") {
    return [
      {
        severity: "error",
        message: `Missing key in ${relativePath} > ${key}`,
        fix: { code: "sync-force", effect: "restore-keys" },
      },
    ];
  }
  if (verdict !== "modified" || keepsTheirs) return [];
  return [
    {
      severity: "warning",
      message: `Modified key in ${relativePath} > ${key}`,
      fix: { code: "sync-force", effect: "restore-value" },
    },
  ];
}
