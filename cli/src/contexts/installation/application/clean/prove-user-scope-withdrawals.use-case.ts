import type { ScopeRecords, ToolRecords } from "../../contract/records/scope-records.js";
import type { Manifest } from "../../domain/manifest.js";
import type { ManifestRepository } from "../../ports/manifest-repository.js";
import type { InstallationCatalog } from "../../ports/tool-sections.js";
import type { MachineClaimsReading } from "../../ports/user-scope/machine-claims-reading.js";
import type { UserHome } from "../../ports/user-scope/user-home.js";
import type { UserScopePluginFileRemoval } from "../../ports/user-scope/user-scope-plugin-files.js";
import type { UserRegistrationWithdrawal } from "../../ports/user-scope/user-scope-purge.js";
import { userPluginsOf } from "./user-plugins-of.js";

/** What ProveUserScopeWithdrawals is built from. */
export interface ProveUserScopeWithdrawalsDeps {
  readonly userManifestRepo: ManifestRepository;
  /** What the machine claims say, with the records they are read from. */
  readonly claims: MachineClaimsReading & Pick<ScopeRecords, "loadRecords">;
  readonly userHome: UserHome;
  readonly userScopePluginFiles: UserScopePluginFileRemoval;
}

export class ProveUserScopeWithdrawals {
  constructor(
    private readonly deps: ProveUserScopeWithdrawalsDeps,
    private readonly tools: InstallationCatalog
  ) {}

  async execute(): Promise<UserRegistrationWithdrawal[]> {
    const manifest = await this.deps.userManifestRepo.load();
    if (manifest === null) return [];
    await this.assertTrackedUserPluginFilesSafe(manifest);
    return this.withdrawalsOf(manifest, await this.deps.claims.loadRecords());
  }

  private async assertTrackedUserPluginFilesSafe(manifest: Manifest): Promise<void> {
    const home = this.deps.userHome.dir();
    for (const { toolId, plugin } of userPluginsOf(manifest, this.tools)) {
      const safe = await this.deps.userScopePluginFiles.proven(
        plugin,
        this.tools.aiProfile(toolId),
        home
      );
      if (safe.size !== plugin.files.size) {
        throw new Error(
          `User clean refused: a tracked file of '${plugin.name}' escaped its user-scope boundary; canonical claims retained.`
        );
      }
    }
  }

  /** A non-AI tool never records a host registration, so a manifest naming one is corrupt. */
  private withdrawalsOf(manifest: Manifest, records: ToolRecords): UserRegistrationWithdrawal[] {
    const home = this.deps.userHome.dir();
    return manifest.getInstalledToolIds().flatMap((toolId) => {
      const registrations = records.get(toolId);
      if (registrations === undefined) return [];
      if (!this.tools.isAiTool(toolId))
        throw new Error(
          `${toolId}: native refs lack a canonical catalogue source; user clean refused.`
        );
      const tool = this.tools.aiProfile(toolId);
      return [
        {
          tool,
          registrations,
          claimedRefs: this.deps.claims.claimsOf(registrations).map((claim) => claim.ref),
          cacheRoot: tool
            .nativeActivation()
            ?.pluginCacheRoot(home, (name) => this.deps.userHome.environment.get(name)),
        },
      ];
    });
  }
}
