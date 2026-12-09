import { join } from "node:path";
import type { InstallationFile } from "../../../../../shared/domain/installation-file.js";
import type { AiToolId } from "../../../../../shared/domain/tool.js";
import type { AssetProvider } from "../../../../../shared/ports/asset-provider.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../../shared/ports/file-writer.js";
import type { ToolCatalog } from "../../../../tools/contract/tool-catalog.js";
import type { SettingsFileAnswers } from "../../../../tools/contract/tool-profile.js";
import type { Manifest } from "../../../domain/manifest.js";
import type { RunPostInstallPipeline } from "../run-post-install-pipeline.use-case.js";
import { buildConfigFiles } from "./build-config-files.js";
import type { BeforeWriteGate, TrackedConfigFiles } from "./tracked-config-files.use-case.js";

export interface InstallRuntimeConfigRequest {
  toolId: AiToolId;
  projectRoot: string;
  manifest: Manifest;
  force: boolean;
  version: string;
  /** Optional per-file gate for the update path: "skip" leaves the file unwritten. */
  onBeforeWriteRegularFile?: BeforeWriteGate;
}

export interface InstallRuntimeConfigResult {
  toolId: AiToolId;
  fileCount: number;
  files: InstallationFile[];
  skipped: boolean;
  warnings: string[];
}

/** What InstallRuntimeConfig is built from. */
export interface InstallRuntimeConfigDeps {
  readonly trackedConfigFiles: TrackedConfigFiles;
  readonly fs: FileReader & FileWriter;
  readonly assets: AssetProvider;
  readonly runPostInstallPipeline: RunPostInstallPipeline;
}

export class InstallRuntimeConfig {
  constructor(
    private readonly deps: InstallRuntimeConfigDeps,
    private readonly tools: ToolCatalog
  ) {}

  async execute(options: InstallRuntimeConfigRequest): Promise<InstallRuntimeConfigResult> {
    const { toolId, manifest, force } = options;
    if (manifest.hasTool(toolId) && !force) {
      return { toolId, fileCount: 0, files: [], skipped: true, warnings: [] };
    }
    const regularFiles = await buildConfigFiles(this.deps, this.tools, options);
    const mergeFiles = await this.buildStaticSettingsFiles(options);
    await this.applyAndTrack(regularFiles, mergeFiles, options);
    const allFiles = [...regularFiles, ...mergeFiles];
    return { toolId, fileCount: allFiles.length, files: allFiles, skipped: false, warnings: [] };
  }

  private async applyAndTrack(
    regularFiles: InstallationFile[],
    mergeFiles: InstallationFile[],
    options: InstallRuntimeConfigRequest
  ): Promise<void> {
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
      recorded: options.manifest.getMergeFiles(options.toolId),
    });
    options.manifest.addTool(options.toolId, options.version, allTracked);
    options.manifest.updateToolMergeFiles(options.toolId, mergeEntries);
    await this.deps.runPostInstallPipeline.execute({
      projectRoot: options.projectRoot,
      manifest: options.manifest,
    });
  }

  private async buildStaticSettingsFiles(
    options: InstallRuntimeConfigRequest
  ): Promise<InstallationFile[]> {
    const result: InstallationFile[] = [];
    for (const cap of this.tools.aiProfile(options.toolId).settingsFiles()) {
      const file = await this.buildStaticSettingsFile(cap, options);
      if (file !== null) result.push(file);
    }
    return result;
  }

  private async buildStaticSettingsFile(
    cap: SettingsFileAnswers,
    options: InstallRuntimeConfigRequest
  ): Promise<InstallationFile | null> {
    if (!cap.appliesWith((toolId) => options.manifest.hasTool(toolId))) return null;
    const content = cap.resolveStaticContent((fileName) =>
      this.deps.assets.loadConfigAsset(options.toolId, fileName)
    );
    if (content === null) return null;
    const relativePath = await cap.resolveOutputPath((path) =>
      this.deps.fs.fileExists(join(options.projectRoot, path))
    );
    return cap.fileOf(content, { relativePath });
  }
}
