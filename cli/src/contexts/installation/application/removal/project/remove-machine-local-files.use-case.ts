import { dirname, join } from "node:path";
import type { ToolId } from "../../../../../shared/domain/tool.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../../shared/ports/file-writer.js";

import type { Manifest } from "../../../domain/manifest.js";
import type { InstallationCatalog } from "../../../ports/tool-sections.js";
import type { ProjectHooksGuard } from "../../shared/assert-project-hooks-unchanged.use-case.js";
import type { RemoveProjectIntegration } from "../remove-project-integration.use-case.js";

/**
 * What `plugins[].files` never tracks: `.claude/settings.local.json`, and what each plugin merged
 * into a tool's shared files (hooks, MCP servers, listed rules, its enabled entry).
 */
export class RemoveMachineLocalFiles {
  constructor(
    private readonly fs: FileReader & FileWriter,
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
      count += await this.deleteSettingsFiles(toolId, projectRoot);
      count += await this.removePluginIntegrations(manifest, toolId, {
        projectRoot,
        hooksGuard,
      });
    }
    return count;
  }

  private async deleteSettingsFiles(toolId: ToolId, projectRoot: string): Promise<number> {
    let count = 0;
    for (const relativePath of this.pathsOf(toolId)) {
      const fullPath = join(projectRoot, relativePath);
      if (!(await this.fs.fileExists(fullPath))) continue;
      await this.fs.deleteFile(fullPath);
      await this.fs.deleteEmptyDirectories(dirname(fullPath));
      count++;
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
