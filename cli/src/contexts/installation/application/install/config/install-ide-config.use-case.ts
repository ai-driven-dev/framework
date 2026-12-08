import { basename } from "node:path";
import type { InstallationFile } from "../../../../../shared/domain/installation-file.js";
import { mergesIntoFile } from "../../../../../shared/domain/merge.js";
import type { IdeToolId } from "../../../../../shared/domain/tool.js";
import type { AssetProvider } from "../../../../../shared/ports/asset-provider.js";
import type { ToolCatalog } from "../../../../tools/contract/tool-catalog.js";
import type { SettingsFileAnswers } from "../../../../tools/contract/tool-profile.js";
import type { Manifest } from "../../../domain/manifest.js";
import type { RunPostInstallPipeline } from "../run-post-install-pipeline.use-case.js";
import type { BeforeWriteGate, TrackedConfigFiles } from "./tracked-config-files.use-case.js";

export interface InstallIdeConfigRequest {
  toolId: IdeToolId;
  projectRoot: string;
  manifest: Manifest;
  force: boolean;
  version: string;
  /** Optional per-file gate for the update path: "skip" leaves the file unwritten. */
  onBeforeWriteRegularFile?: BeforeWriteGate;
}

export interface InstallIdeConfigResult {
  toolId: IdeToolId;
  fileCount: number;
  files: InstallationFile[];
  skipped: boolean;
  warnings: string[];
}

/** What InstallIdeConfig is built from. */
export interface InstallIdeConfigDeps {
  readonly trackedConfigFiles: TrackedConfigFiles;
  readonly assets: AssetProvider;
  readonly runPostInstallPipeline: RunPostInstallPipeline;
}

export class InstallIdeConfig {
  constructor(
    private readonly deps: InstallIdeConfigDeps,
    private readonly tools: ToolCatalog
  ) {}

  async execute(options: InstallIdeConfigRequest): Promise<InstallIdeConfigResult> {
    const { toolId, manifest, force } = options;
    if (manifest.hasTool(toolId) && !force) {
      return { toolId, fileCount: 0, files: [], skipped: true, warnings: [] };
    }
    const { regularFiles, mergeFiles } = await this.buildSettingsFiles(options);
    const allTracked = await this.deps.trackedConfigFiles.execute({
      kind: "write-and-track",
      files: regularFiles,
      projectRoot: options.projectRoot,
      onBeforeWrite: options.onBeforeWriteRegularFile,
    });
    const mergeEntries = await this.deps.trackedConfigFiles.execute({
      kind: "merge-and-track",
      files: mergeFiles,
      projectRoot: options.projectRoot,
      recorded: manifest.getMergeFiles(toolId),
    });
    const allFiles = [...regularFiles, ...mergeFiles];
    manifest.addTool(toolId, options.version, allTracked);
    manifest.updateToolMergeFiles(toolId, mergeEntries);
    await this.deps.runPostInstallPipeline.execute({
      projectRoot: options.projectRoot,
      manifest,
    });
    return {
      toolId,
      fileCount: allFiles.length,
      files: allFiles,
      skipped: false,
      warnings: [],
    };
  }

  private async buildSettingsFiles(
    options: InstallIdeConfigRequest
  ): Promise<{ regularFiles: InstallationFile[]; mergeFiles: InstallationFile[] }> {
    const capabilities = this.tools.ideProfile(options.toolId).settingsFiles();
    const regularFiles: InstallationFile[] = [];
    const mergeFiles: InstallationFile[] = [];
    for (const capability of capabilities) {
      const file = await this.buildSettingsFile(capability, options);
      if (file === null) continue;
      if (mergesIntoFile(file.mergeStrategy)) mergeFiles.push(file);
      else regularFiles.push(file);
    }
    return { regularFiles, mergeFiles };
  }

  private async buildSettingsFile(
    capability: SettingsFileAnswers,
    options: InstallIdeConfigRequest
  ): Promise<InstallationFile | null> {
    const outputPath = capability.outputPath();
    const userOwned = await this.deps.trackedConfigFiles.execute({
      kind: "is-user-owned",
      relativePath: outputPath,
      projectRoot: options.projectRoot,
      manifest: options.manifest,
    });
    if (userOwned) return null;
    const fileName = basename(outputPath);
    const asset = this.deps.assets.loadConfigAsset(options.toolId, fileName);
    const content = typeof asset === "string" ? asset : JSON.stringify(asset, null, 2);
    return capability.fileOf(content);
  }
}
