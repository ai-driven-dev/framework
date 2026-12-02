import type { AiToolId } from "../../../../shared/domain/tool.js";
import type { Lock } from "../../../../shared/ports/lock.js";
import { Manifest } from "../../domain/manifest.js";
import type { ManifestRepository } from "../../ports/manifest-repository.js";

export interface ConfigureMachineScopeRequest<T> {
  readonly toolIds: readonly AiToolId[];
  readonly whileHeld: (created: boolean) => Promise<T>;
}

/** Holds the machine lock for all that runs after it, so two runs never interleave writes. */
export class ConfigureMachineScope {
  constructor(
    private readonly userManifestRepo: ManifestRepository & Lock,
    private readonly currentVersion: string
  ) {}

  execute<T>({ toolIds, whileHeld }: ConfigureMachineScopeRequest<T>): Promise<T> {
    return this.userManifestRepo.withExclusiveAccess(async () => {
      const created = await this.initialize();
      await this.registerTools(toolIds);
      return whileHeld(created);
    });
  }

  /** Creates the machine manifest when there is none. True when it did. */
  private async initialize(): Promise<boolean> {
    const existing = await this.userManifestRepo.load();
    if (existing !== null) return false;
    await this.userManifestRepo.save(Manifest.create());
    return true;
  }

  /** A bare entry means registered at user scope, installed under no project. */
  private async registerTools(toolIds: readonly AiToolId[]): Promise<void> {
    const manifest = await this.userManifestRepo.load();
    if (manifest === null) return;
    const version = this.currentVersion;
    let changed = false;
    for (const toolId of toolIds) {
      if (manifest.getToolVersion(toolId) === version) continue;
      if (manifest.hasTool(toolId)) manifest.restampTool(toolId, version);
      else manifest.addTool(toolId, version, []);
      changed = true;
    }
    if (changed) await this.userManifestRepo.save(manifest);
  }
}
