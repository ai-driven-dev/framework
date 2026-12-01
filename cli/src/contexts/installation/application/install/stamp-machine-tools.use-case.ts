import type { AiToolId } from "../../../../shared/domain/tool.js";
import type { Lock } from "../../../../shared/ports/lock.js";
import type { ManifestRepository } from "../../ports/manifest-repository.js";

/** Records the running version on the tools the machine manifest already holds, the version doctor
 * words as the one that installed them. A tool it does not hold is left out, and a machine with no
 * manifest has none to stamp. */
export class StampMachineTools {
  constructor(
    private readonly userManifestRepo: ManifestRepository & Lock,
    private readonly currentVersion: string
  ) {}

  execute({ toolIds }: { readonly toolIds: readonly AiToolId[] }): Promise<void> {
    return this.userManifestRepo.withExclusiveAccess(async () => {
      const manifest = await this.userManifestRepo.load();
      const stale = toolIds.filter(
        (id) => manifest?.hasTool(id) && manifest.getToolVersion(id) !== this.currentVersion
      );
      if (manifest === null || stale.length === 0) return;
      for (const id of stale) manifest.restampTool(id, this.currentVersion);
      await this.userManifestRepo.save(manifest);
    });
  }
}
