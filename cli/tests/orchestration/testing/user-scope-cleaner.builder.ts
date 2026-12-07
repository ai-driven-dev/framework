import {
  recordsOf,
  userScopePluginFilesOf,
} from "../../../src/composition/contexts/installation.js";
import { userScopeFilesSafeToDelete } from "../../../src/composition/contexts/machine-claims.js";
import type { RegisteredCatalog } from "../../../src/composition/contexts/tools.js";
import { wireCleanClaims } from "../../../src/composition/orchestration/clean-claims.js";
import { RemoveMarketplace } from "../../../src/contexts/distribution/application/remove/remove-marketplace.use-case.js";
import { FRAMEWORK_MARKETPLACE_NAME } from "../../../src/contexts/distribution/contract/marketplace.js";
import type { MarketplaceRegistry } from "../../../src/contexts/distribution/ports/marketplace-registry.js";
import { hostPortsOver } from "../../../src/contexts/host-registration/application/host-ports-over.js";
import type { RemoveServerPlugins } from "../../../src/contexts/host-registration/application/server/remove-server-plugins.use-case.js";
import { WithdrawFromHost } from "../../../src/contexts/host-registration/application/withdraw/withdraw-from-host.use-case.js";
import type {
  HostPortMaps,
  HostPorts,
} from "../../../src/contexts/host-registration/ports/host-ports.js";
import { InspectUserScopeFiles } from "../../../src/contexts/installation/application/clean/inspect-user-scope-files.use-case.js";
import { ProveUserScopeWithdrawals } from "../../../src/contexts/installation/application/clean/prove-user-scope-withdrawals.use-case.js";
import {
  PurgeUserScopeFiles,
  type PurgeUserScopeFilesDeps,
} from "../../../src/contexts/installation/application/clean/purge-user-scope-files.js";
import { PurgeUserScopeMachine } from "../../../src/contexts/installation/application/clean/purge-user-scope-machine.use-case.js";
import type { MachineStateGuards } from "../../../src/contexts/installation/application/removal/purge-machine-state.js";
import {
  PurgeMachineState,
  type PurgeMachineStateDeps,
} from "../../../src/contexts/installation/application/removal/purge-machine-state.js";
import type { ScopeRecords } from "../../../src/contexts/installation/contract/records/scope-records.js";
import { ResolvePurgeCandidate } from "../../../src/contexts/machine-claims/application/resolve-purge-candidate.use-case.js";
import type { UserSourceReferences } from "../../../src/contexts/machine-claims/ports/user-source-references.js";
import {
  CleanUserScope,
  type CleanUserScopeDeps,
} from "../../../src/orchestration/clean/clean-user-scope.use-case.js";
import { ConfirmRemoval } from "../../../src/orchestration/clean/confirm-removal.use-case.js";
import { InspectUserScope } from "../../../src/orchestration/clean/inspect-user-scope.use-case.js";
import { RemoveUserScope } from "../../../src/orchestration/clean/remove-user-scope.use-case.js";
import { CapturingLogger } from "../../shared/testing/capturing-logger.fake.js";
import { InMemoryEnvironment } from "../../shared/testing/in-memory-environment.fake.js";
import { InMemoryFileAdapter } from "../../shared/testing/in-memory-file-adapter.fake.js";
import { InMemoryMarketplaceRegistry } from "../../shared/testing/in-memory-marketplace-registry.fake.js";

/** What a test names; everything else is the empty or in-memory default. */
export interface UserScopeCleanerParts extends Partial<HostPortMaps> {
  tools: RegisteredCatalog;
  repo: PurgeUserScopeFilesDeps["userManifestRepo"] & ScopeRecords;
  fs?: PurgeMachineStateDeps["fs"];
  logger?: PurgeMachineStateDeps["logger"];
  marketplaceRegistry?: MarketplaceRegistry;
  userConfigDir?: () => string;
  homeDir?: () => string;
  userSourceReferences?: UserSourceReferences;
  prompter?: ConstructorParameters<typeof ConfirmRemoval>[0];
  /** What removes the plugins aidd installed in a host's own server; none installed by default. */
  removeServerPlugins?: Pick<RemoveServerPlugins, "execute">;
}

function hostPortsOf(parts: Partial<HostPortMaps>): HostPorts {
  return hostPortsOver({
    activators: parts.activators ?? new Map(),
    pluginRegistries: parts.pluginRegistries ?? new Map(),
    marketplaceRegistries: parts.marketplaceRegistries ?? new Map(),
    sources: parts.sources ?? new Map(),
  });
}

export function userScopeCleanerDeps(parts: UserScopeCleanerParts): CleanUserScopeDeps {
  const fs = parts.fs ?? new InMemoryFileAdapter();
  const logger = parts.logger ?? new CapturingLogger();
  const homeDir = parts.homeDir ?? (() => "/fake-home");
  const purgeCache = new ResolvePurgeCandidate(fs, logger);
  const guards: MachineStateGuards = {
    userConfigDir: parts.userConfigDir ?? (() => "/fake-home/.config/aidd"),
    resolveCacheCandidate: (cacheRoot, segments, label) =>
      purgeCache.execute(cacheRoot, segments, label),
    frameworkMarketplaceName: FRAMEWORK_MARKETPLACE_NAME,
  };
  const userScopeParts = {
    userManifestRepo: parts.repo,
    claims: recordsOf(parts.repo),
    purgeMachineState: new PurgeMachineState({ fs, logger, guards }),
    homeDir,
    userHome: { dir: homeDir, environment: new InMemoryEnvironment() },
    userScopePluginFiles: userScopePluginFilesOf(fs, (plugin, tool, home) =>
      userScopeFilesSafeToDelete({ fs, logger, home }, plugin, tool)
    ),
  };
  const purgeFiles = new PurgeUserScopeFiles({
    userManifestRepo: parts.repo,
    inspection: new InspectUserScopeFiles(userScopeParts, parts.tools),
    withdrawals: new ProveUserScopeWithdrawals(userScopeParts, parts.tools),
    machinePurge: new PurgeUserScopeMachine(userScopeParts, parts.tools),
  });
  const claims = wireCleanClaims({
    fs,
    logger,
    userManifestRepo: parts.repo,
    userSourceReferences: parts.userSourceReferences,
    purgeCache,
  });
  return {
    purgeFiles,
    inspect: new InspectUserScope({ purgeFiles, claims, logger }),
    confirm: new ConfirmRemoval(parts.prompter),
    remove: new RemoveUserScope({
      purgeFiles,
      withdrawFromHost: new WithdrawFromHost(fs, logger, hostPortsOf(parts)),
      removeMarketplace: new RemoveMarketplace(
        parts.marketplaceRegistry ?? new InMemoryMarketplaceRegistry()
      ),
      removeServerPlugins: parts.removeServerPlugins ?? { execute: async () => new Map() },
      claims,
    }),
  };
}

export function userScopeCleaner(parts: UserScopeCleanerParts): CleanUserScope {
  return new CleanUserScope(userScopeCleanerDeps(parts));
}
