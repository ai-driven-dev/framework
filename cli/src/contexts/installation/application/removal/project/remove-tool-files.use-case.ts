import { dirname, join } from "node:path";
import type { MergeFileEntry } from "../../../../../shared/domain/merge.js";
import type { ToolId } from "../../../../../shared/domain/tool.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../../shared/ports/file-writer.js";
import type { Logger } from "../../../../../shared/ports/logger.js";
import type { ToolCatalog } from "../../../../tools/contract/tool-catalog.js";
import type { Manifest } from "../../../domain/manifest.js";
import type { FileMerger } from "../../../ports/file-merger.js";
import { deletePluginFilesForTool } from "../../plugin/files/delete-plugin-files.js";
import {
  bundledSettingsAt,
  deleteMergedFile,
  leftOfMergedFile,
  splitCoOwned,
} from "./clean-merge-file-keys.js";

/** One tool leaving a project, among the tools leaving with it. */
export interface ToolRemoval {
  readonly toolId: ToolId;
  readonly allToolIds: readonly ToolId[];
  readonly manifest: Manifest;
  readonly projectRoot: string;
}

/** What other installed tools own is left in place. */
export class RemoveToolFiles {
  constructor(
    private readonly fs: FileReader & FileWriter & FileMerger,
    private readonly logger: Logger,
    private readonly tools: ToolCatalog,
    private readonly homedir: () => string
  ) {}

  /** The paths deleted, relative to the project. */
  async execute(removal: ToolRemoval): Promise<string[]> {
    const { toolId, manifest, projectRoot } = removal;
    this.logger.info(`Removing ${toolId} files...`);
    const deletedFiles = await this.deleteToolFiles(removal);
    await this.removeAllPluginFiles(toolId, manifest, projectRoot);
    return deletedFiles;
  }

  private async deleteToolFiles(removal: ToolRemoval): Promise<string[]> {
    const { toolId, manifest, projectRoot } = removal;
    const sharedPaths = this.computeSharedPaths(removal);
    const mergeFilePaths = this.collectMergeFilePaths(toolId, manifest);
    const deleted: string[] = [];
    for (const relativePath of this.collectToolPaths(toolId, manifest)) {
      const isMerge = mergeFilePaths.has(relativePath);
      if (!isMerge && sharedPaths.has(relativePath)) continue;
      const removed = isMerge
        ? await this.removeMergeFile(removal, relativePath)
        : await this.deleteTracked(join(projectRoot, relativePath));
      if (removed) deleted.push(relativePath);
    }
    return deleted;
  }

  private async deleteTracked(fullPath: string): Promise<true> {
    await this.fs.deleteFile(fullPath);
    await this.fs.deleteEmptyDirectories(dirname(fullPath));
    return true;
  }

  private async removeAllPluginFiles(
    toolId: ToolId,
    manifest: Manifest,
    projectRoot: string
  ): Promise<void> {
    if (!this.tools.isAiTool(toolId)) return;
    for (const plugin of manifest.getPlugins(toolId)) {
      await deletePluginFilesForTool(
        {
          files: plugin.files,
          scope: plugin.scope,
          tool: this.tools.aiProfile(toolId),
          projectRoot,
          homedir: this.homedir,
        },
        this.fs
      );
    }
  }

  private collectMergeFilePaths(toolId: ToolId, manifest: Manifest): Set<string> {
    return new Set(this.mergeFilesOf(toolId, manifest).map((m) => m.relativePath));
  }

  private collectToolPaths(toolId: ToolId, manifest: Manifest): string[] {
    const filePaths = manifest.getToolFiles(toolId).map((f) => f.relativePath);
    const mergePaths = manifest.getMergeFiles(toolId).map((m) => m.relativePath);
    return [...filePaths, ...mergePaths];
  }

  private async removeMergeFile(removal: ToolRemoval, relativePath: string): Promise<boolean> {
    const { toolId, manifest, projectRoot } = removal;
    const mergeFile = this.mergeFilesOf(toolId, manifest).find(
      (m) => m.relativePath === relativePath
    );
    const fullPath = join(projectRoot, relativePath);
    if (!mergeFile || !(await this.fs.fileExists(fullPath))) return false;
    const bundled = bundledSettingsAt(this.tools.profile(toolId), relativePath);
    // A file the tool ships content into is co-owned: only that content leaves, whoever else owns it.
    const canDelete = bundled === null && this.computeDeletePermission(removal, relativePath);
    return this.removeFromMergedFile(fullPath, { mergeFile, bundled, canDelete });
  }

  private async removeFromMergedFile(
    fullPath: string,
    {
      mergeFile,
      bundled,
      canDelete,
    }: { mergeFile: MergeFileEntry; bundled: string | null; canDelete: boolean }
  ): Promise<boolean> {
    if (!canDelete && bundled === null && Object.keys(mergeFile.entries).length === 0) return false;
    const left =
      canDelete && mergeFile.sectionKey === null
        ? null
        : await leftOfMergedFile(this.fs, fullPath, { mergeFile, bundled });
    if (left === null || canDelete) {
      await deleteMergedFile(this.fs, fullPath);
      return true;
    }
    await this.fs.writeConfigFile(fullPath, left);
    return false;
  }

  /** Its merged files, with what an earlier release tracked whole in a file it ships content into. */
  private mergeFilesOf(toolId: ToolId, manifest: Manifest): MergeFileEntry[] {
    const shipped = (relativePath: string) =>
      bundledSettingsAt(this.tools.profile(toolId), relativePath);
    const { coOwned } = splitCoOwned(manifest.getToolFiles(toolId), shipped);
    return [...manifest.getMergeFiles(toolId), ...coOwned];
  }

  private computeDeletePermission(removal: ToolRemoval, relativePath: string): boolean {
    const otherOwnersExist = this.otherToolsOwnMergeFile(removal, relativePath);
    const isIdeTool = !this.tools.isAiTool(removal.toolId);
    return !otherOwnersExist && !isIdeTool;
  }

  private otherToolsOwnMergeFile(removal: ToolRemoval, relativePath: string): boolean {
    const { toolId, allToolIds, manifest } = removal;
    const uninstallingSet = new Set([toolId, ...allToolIds]);
    return manifest
      .getInstalledToolIds()
      .filter((id) => !uninstallingSet.has(id))
      .some((id) => manifest.getMergeFiles(id).some((m) => m.relativePath === relativePath));
  }

  private computeSharedPaths(removal: ToolRemoval): Set<string> {
    const { toolId, allToolIds, manifest } = removal;
    const remainingToolIds = manifest
      .getInstalledToolIds()
      .filter((id) => id !== toolId && !allToolIds.includes(id));
    return new Set([
      ...remainingToolIds.flatMap((id) => manifest.getToolFiles(id).map((f) => f.relativePath)),
      ...remainingToolIds.flatMap((id) => manifest.getMergeFiles(id).map((m) => m.relativePath)),
    ]);
  }
}
