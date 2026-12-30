import type { ManifestRepository } from "../../ports/manifest-repository.js";

/** Opaque on purpose: the manifest itself stays inside installation. */
export interface MachineInstallationView {
  readonly toolIds: readonly string[];
  versionOf(toolId: string): string | undefined;
  hasUserPlugins(toolId: string): boolean;
}

export class ReadMachineInstallation {
  constructor(private readonly userManifestRepo: Pick<ManifestRepository, "load">) {}

  async execute(): Promise<MachineInstallationView | null> {
    const manifest = await this.userManifestRepo.load();
    if (manifest === null) return null;
    return {
      toolIds: manifest.getInstalledToolIds(),
      versionOf: (toolId) => manifest.getToolVersion(toolId),
      hasUserPlugins: (toolId) =>
        manifest.getPlugins(toolId).some((plugin) => plugin.scope === "user"),
    };
  }
}
