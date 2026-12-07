import type { WithdrawFromHost } from "../../contexts/host-registration/application/withdraw/withdraw-from-host.use-case.js";
import type {
  PluginHostReach,
  ProjectPluginWithdrawalSteps,
} from "../../contexts/installation/application/removal/project-plugin-withdrawal.js";
import type {
  RemovePluginRequest,
  RemovePlugin as RemoveProjectPluginFiles,
} from "../../contexts/installation/application/removal/remove-plugin.use-case.js";
import type { PluginRemovalClaims } from "../../contexts/machine-claims/contract/plugin-removal-claims.js";
import type { EnvironmentReader } from "../../contexts/tools/contract/home-path.js";
import { pluginRefRecords } from "./plugin-ref-records.js";
import { withdrawalClaimsOf } from "./withdrawal-claims.js";

export interface RemovePluginDeps {
  readonly remove: Pick<RemoveProjectPluginFiles, "execute">;
  readonly withdrawFromHost: Pick<WithdrawFromHost, "execute">;
  readonly claims: PluginRemovalClaims;
  readonly readEnvironment: EnvironmentReader;
  readonly records: Parameters<typeof pluginRefRecords>[0];
}

function withdrawnOf(reach: PluginHostReach) {
  const { name, scope } = reach.plugin.plugin;
  const { marketplace } = reach.plugin;
  return marketplace === undefined ? undefined : { name, marketplace, scope };
}

/** The host lets it go first, checked against machine claims; then files and claims are dropped. */
export class RemovePlugin {
  constructor(private readonly deps: RemovePluginDeps) {}

  execute(request: Omit<RemovePluginRequest, "home" | "withdrawal">): Promise<void> {
    return this.deps.remove.execute({
      ...request,
      home: this.deps.claims.home,
      withdrawal: this.withdrawal(),
    });
  }

  private withdrawal(): ProjectPluginWithdrawalSteps {
    const { withdrawFromHost, claims, records } = this.deps;
    return {
      assertSource: async (source) => {
        const plugin = withdrawnOf(source);
        if (plugin === undefined) return;
        const { toolId, tool, projectRoot, registrations } = source;
        await withdrawFromHost.execute({
          kind: "prove-project-source",
          tool,
          plugin,
          projectRoot,
          registrations,
          isMachineOwned: (ref) => claims.isMachineOwned(toolId, ref),
        });
      },
      withdraw: (reach) => this.withdraw(reach),
      isMachineOwned: (toolId, ref) => claims.isMachineOwned(toolId, ref),
      ...pluginRefRecords(records),
      detachNativeRefs: (projectRoot, refsByTool) =>
        claims.detachNativeRefs(projectRoot, refsByTool),
      detachUserPlugin: (toolId, name, projectRoot) =>
        claims.detachUserPlugin(toolId, name, projectRoot),
    };
  }

  private async withdraw(reach: PluginHostReach): Promise<boolean | undefined> {
    const plugin = withdrawnOf(reach);
    if (plugin === undefined) return undefined;
    const { tool, projectRoot, registrations } = reach;
    return this.deps.withdrawFromHost.execute({
      kind: "withdraw-plugin",
      tool,
      plugin,
      projectRoot,
      registrations,
      pluginCacheRoot: tool
        .nativeActivation()
        ?.pluginCacheRoot(this.deps.claims.home, this.deps.readEnvironment),
      claims: withdrawalClaimsOf(this.deps.claims, { toolId: tool.toolId, tool, projectRoot }),
    });
  }
}
