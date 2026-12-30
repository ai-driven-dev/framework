import { dirname, join } from "node:path";
import { isMergeContentEmpty } from "../../../../../shared/domain/merge.js";
import type { ToolId } from "../../../../../shared/domain/tool.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../../shared/ports/file-writer.js";
import type { Manifest } from "../../../domain/manifest.js";
import { removeEntriesFromJson } from "../../../domain/merged-files/merge-removal.js";
import type { FileMerger } from "../../../ports/file-merger.js";
import type { InstallationCatalog } from "../../../ports/tool-sections.js";
import type { ProjectHooksGuard } from "../../shared/assert-project-hooks-unchanged.use-case.js";
import type { RemoveProjectIntegration } from "../remove-project-integration.use-case.js";

/**
 * What `plugins[].files` never tracks: the marketplaces aidd registered in the machine-local
 * settings the host writes (`.claude/settings.local.json`), and what each plugin merged into a
 * tool's shared files (hooks, MCP servers, listed rules, its enabled entry).
 */
export class RemoveMachineLocalFiles {
  constructor(
    private readonly fs: FileReader & FileWriter & FileMerger,
    private readonly tools: InstallationCatalog,
    private readonly removeIntegration: Pick<RemoveProjectIntegration, "execute">
  ) {}

  private pathsOf(toolId: ToolId): readonly string[] {
    return this.tools.profile(toolId).machineLocalFiles();
  }

  /** Removes them from every installed tool and returns how many that was. */
  async execute(
    manifest: Manifest,
    projectRoot: string,
    hooksGuard: ProjectHooksGuard
  ): Promise<number> {
    let count = 0;
    for (const toolId of manifest.getInstalledToolIds()) {
      count += await this.releaseSettingsFiles(manifest, toolId, projectRoot);
      count += await this.removePluginIntegrations(manifest, toolId, {
        projectRoot,
        hooksGuard,
      });
    }
    return count;
  }

  /** The file goes once nothing but aidd's registrations was in it; counted only then. */
  private async releaseSettingsFiles(
    manifest: Manifest,
    toolId: ToolId,
    projectRoot: string
  ): Promise<number> {
    const key = this.tools.aiProfileIfAny(toolId)?.marketplaceRegistration()?.marketplacesKey();
    const ours = manifest.getRecordedPlugins(toolId).flatMap((p) => p.marketplace ?? []);
    let count = 0;
    for (const relativePath of this.pathsOf(toolId)) {
      const fullPath = join(projectRoot, relativePath);
      if (key === undefined || !(await this.fs.fileExists(fullPath))) continue;
      const file = { path: fullPath, content: await this.fs.readConfigFile(fullPath) };
      const left = removeEntriesFromJson(file, key, ours);
      if (isMergeContentEmpty(left, null)) {
        await this.fs.deleteFile(fullPath);
        await this.fs.deleteEmptyDirectories(dirname(fullPath));
        count++;
      } else await this.fs.writeConfigFile(fullPath, left);
    }
    return count;
  }

  private async removePluginIntegrations(
    manifest: Manifest,
    toolId: ToolId,
    project: { projectRoot: string; hooksGuard: ProjectHooksGuard }
  ): Promise<number> {
    const { projectRoot, hooksGuard } = project;
    if (!this.tools.isAiTool(toolId)) return 0;
    let count = 0;
    for (const plugin of manifest.getRecordedPlugins(toolId)) {
      if (
        await this.removeIntegration.execute({
          plugin,
          tool: this.tools.aiProfile(toolId),
          projectRoot,
          manifest,
          guard: hooksGuard,
        })
      )
        count++;
    }
    return count;
  }
}
