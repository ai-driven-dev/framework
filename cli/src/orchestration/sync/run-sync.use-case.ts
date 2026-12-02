import type { RestoreTool } from "../../contexts/installation/application/restore/project/restore-tool.use-case.js";
import { SyncFailedError } from "../orchestration.error.js";
import type { RestoreAll, RestoreAllResult } from "./restore-all.use-case.js";
import type { SyncSettingsResult } from "./settings/sync-settings.js";
import type { SyncSettings } from "./settings/sync-settings.use-case.js";

type ToolRestoreResult = Awaited<ReturnType<RestoreTool["execute"]>>;

export interface RunSyncRequest {
  projectRoot: string;
  force: boolean;
  interactive: boolean;
  tool?: string;
  plugin?: string;
  files: readonly string[];
}

export interface RunSyncReport {
  restored(result: RestoreAllResult): void;
  toolRestored(result: ToolRestoreResult): void;
  activated(activation: SyncSettingsResult): void;
}

/** A run that errored synced nothing for that scope, so it throws and the translator turns that into the non-zero exit. */
export class RunSync {
  constructor(
    private readonly restoreAll: Pick<RestoreAll, "execute">,
    private readonly restoreTool: Pick<RestoreTool, "execute">,
    private readonly syncSettings: Pick<SyncSettings, "execute">
  ) {}

  async execute(command: RunSyncRequest, report: RunSyncReport): Promise<void> {
    if (command.tool !== undefined) return this.executeTool(command, command.tool, report);
    const { projectRoot, force, interactive } = command;
    const result = await this.restoreAll.execute(projectRoot, force, !force && interactive);
    report.restored(result);

    // After restoration: activation drives the host CLI that writes into the settings file restoration regenerates.
    const activation = await this.syncSettings.execute({
      projectRoot,
      recreateFrameworkIfMissing: true,
    });
    report.activated(activation);
    if (result.failed || activation.failed) {
      throw new SyncFailedError([...result.errors, ...activation.errors]);
    }
  }

  private async executeTool(
    command: RunSyncRequest,
    toolId: string,
    report: RunSyncReport
  ): Promise<void> {
    const { projectRoot, files } = command;
    const result = await this.restoreTool.execute({
      projectRoot,
      toolId,
      files: files.length > 0 ? [...files] : undefined,
      force: command.force,
      interactive: command.interactive,
      pluginName: command.plugin,
    });
    report.toolRestored(result);

    // Narrowed to this one tool so fixing it re-drives no other tool's activation.
    const activation = await this.syncSettings.execute({
      projectRoot,
      toolIds: result.tools.map((tool) => tool.toolId),
      recreateFrameworkIfMissing: true,
    });
    report.activated(activation);
    if (activation.failed) throw new SyncFailedError(activation.errors);
  }
}
