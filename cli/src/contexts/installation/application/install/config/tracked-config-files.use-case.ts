import { join } from "node:path";
import { InstallationFile } from "../../../../../shared/domain/installation-file.js";
import { entriesAiddWrote, type MergeFileEntry } from "../../../../../shared/domain/merge.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../../shared/ports/file-writer.js";
import type { Logger } from "../../../../../shared/ports/logger.js";
import type { Manifest } from "../../../domain/manifest.js";
import type { FileMerger } from "../../../ports/file-merger.js";

/** Decides, for one file about to be written, whether the write goes ahead. */
export type BeforeWriteGate = (relativePath: string) => Promise<"write" | "skip">;

export interface TrackedConfigFilesRequest {
  kind: "is-user-owned";
  relativePath: string;
  projectRoot: string;
  manifest: Manifest;
}

export interface WriteAndTrackRequest {
  kind: "write-and-track";
  files: InstallationFile[];
  projectRoot: string;
  onBeforeWrite?: BeforeWriteGate;
}

export interface MergeAndTrackRequest {
  kind: "merge-and-track";
  files: InstallationFile[];
  projectRoot: string;
  /** What the earlier install recorded in each file; none for a file it never merged into. */
  recorded: readonly MergeFileEntry[];
}

export type AnyTrackedConfigFilesRequest =
  | TrackedConfigFilesRequest
  | WriteAndTrackRequest
  | MergeAndTrackRequest;

export class TrackedConfigFiles {
  constructor(
    private readonly fs: FileReader & FileWriter & FileMerger,
    private readonly logger: Logger
  ) {}

  /** `is-user-owned` marks a file the manifest does not track as the user's: left alone, warned. */
  async execute(command: TrackedConfigFilesRequest): Promise<boolean>;
  async execute(command: WriteAndTrackRequest): Promise<InstallationFile[]>;
  async execute(command: MergeAndTrackRequest): Promise<MergeFileEntry[]>;
  async execute(
    command: AnyTrackedConfigFilesRequest
  ): Promise<boolean | InstallationFile[] | MergeFileEntry[]> {
    switch (command.kind) {
      case "is-user-owned":
        return this.isUserOwned(command);
      case "write-and-track":
        return this.writeAndTrack(command);
      case "merge-and-track":
        return this.mergeAndTrack(command);
    }
  }

  private async isUserOwned({
    relativePath,
    projectRoot,
    manifest,
  }: TrackedConfigFilesRequest): Promise<boolean> {
    if (!(await this.fs.fileExists(join(projectRoot, relativePath)))) return false;
    if (manifest.isFileTracked(relativePath)) return false;
    this.logger.warn(`Skipping ${relativePath} — exists but not tracked by aidd`);
    return true;
  }

  /** A file the gate skips is tracked by the hash it holds on disk. */
  private async writeAndTrack({
    files,
    projectRoot,
    onBeforeWrite,
  }: WriteAndTrackRequest): Promise<InstallationFile[]> {
    const tracked: InstallationFile[] = [];
    for (const file of files) {
      const decision = onBeforeWrite ? await onBeforeWrite(file.relativePath) : "write";
      if (decision === "skip") {
        tracked.push(await this.skippedFileOnDisk(file, projectRoot));
        continue;
      }
      await this.fs.writeFile(join(projectRoot, file.relativePath), file.content);
      tracked.push(file);
    }
    return tracked;
  }

  /** Merges each file into the one on disk and answers what aidd wrote there. */
  private async mergeAndTrack({
    files,
    projectRoot,
    recorded,
  }: MergeAndTrackRequest): Promise<MergeFileEntry[]> {
    const entries: MergeFileEntry[] = [];
    for (const file of files) {
      const earlier = recorded.find((m) => m.relativePath === file.relativePath);
      entries.push(await this.mergeOne(file, { projectRoot, earlier: earlier?.entries }));
    }
    return entries;
  }

  private async mergeOne(
    file: InstallationFile,
    {
      projectRoot,
      earlier,
    }: { projectRoot: string; earlier: MergeFileEntry["entries"] | undefined }
  ): Promise<MergeFileEntry> {
    const path = join(projectRoot, file.relativePath);
    const theirs = earlier === undefined && (await this.holdsContent(path));
    const before = (await this.fs.fileExists(path)) ? await this.fs.readConfigFile(path) : null;
    await this.fs.mergeConfigFile(path, file.content, {
      strategy: file.mergeStrategy,
      recorded: earlier ?? {},
    });
    if (theirs) {
      this.logger.info(
        `Merged into ${file.relativePath}, which you already had: what you set stays.`
      );
    }
    const merged = await this.fs.readConfigFile(path);
    const at = { sectionKey: null, path, strategy: file.mergeStrategy };
    const shipped = file.content;
    const aidd = entriesAiddWrote({ merged, shipped, before, earlier: earlier ?? {} }, at);
    return { relativePath: file.relativePath, sectionKey: null, entries: aidd };
  }

  /** A file holding only whitespace is read as no file, so it is nobody's. */
  private async holdsContent(path: string): Promise<boolean> {
    return (await this.fs.fileExists(path)) && (await this.fs.readFile(path)).trim() !== "";
  }

  private async skippedFileOnDisk(
    file: InstallationFile,
    projectRoot: string
  ): Promise<InstallationFile> {
    const diskHash = await this.fs.readFileHash(join(projectRoot, file.relativePath));
    return new InstallationFile({ relativePath: file.relativePath, content: "", hash: diskHash });
  }
}
