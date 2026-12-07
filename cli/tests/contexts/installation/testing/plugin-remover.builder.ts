import {
  recordsOf,
  type registrationRecordRules,
  userScopePluginFilesOf,
} from "../../../../src/composition/contexts/installation.js";
import {
  lenientSourceReferences,
  machineOwnership,
  sharedSourceReads,
  userScopeFilesSafeToDelete,
} from "../../../../src/composition/contexts/machine-claims.js";
import type { RegisteredCatalog } from "../../../../src/composition/contexts/tools.js";
import {
  claimedRefWithdrawal,
  underMachineHome,
} from "../../../../src/composition/orchestration/plugin.js";
import { homeDirResolver } from "../../../../src/composition/user-config-dir.js";
import { FRAMEWORK_MARKETPLACE_NAME } from "../../../../src/contexts/distribution/contract/marketplace.js";
import { hostPortsOver } from "../../../../src/contexts/host-registration/application/host-ports-over.js";
import { WithdrawFromHost } from "../../../../src/contexts/host-registration/application/withdraw/withdraw-from-host.use-case.js";
import { RemovePlugin as RemoveProjectPluginFiles } from "../../../../src/contexts/installation/application/removal/remove-plugin.use-case.js";
import { RemoveUserPlugin } from "../../../../src/contexts/installation/application/removal/remove-user-plugin.use-case.js";
import type { ScopeRecords } from "../../../../src/contexts/installation/contract/records/scope-records.js";
import type { ManifestRepository } from "../../../../src/contexts/installation/ports/manifest-repository.js";
import type { InstallationMarketplaceRegistry } from "../../../../src/contexts/installation/ports/marketplace-sources.js";
import { pluginRemovalClaims } from "../../../../src/contexts/machine-claims/application/removal/plugin-removal-claims.js";
import { ResolvePurgeCandidate } from "../../../../src/contexts/machine-claims/application/resolve-purge-candidate.use-case.js";
import { RemoveMachinePlugin } from "../../../../src/orchestration/plugin/remove-machine-plugin.use-case.js";
import { RemovePlugin } from "../../../../src/orchestration/plugin/remove-plugin.use-case.js";
import type { FileReader } from "../../../../src/shared/ports/file-reader.js";
import type { FileWriter } from "../../../../src/shared/ports/file-writer.js";
import type { Lock } from "../../../../src/shared/ports/lock.js";
import type { Logger } from "../../../../src/shared/ports/logger.js";
import { CapturingLogger } from "../../../shared/testing/capturing-logger.fake.js";
import { InMemoryEnvironment } from "../../../shared/testing/in-memory-environment.fake.js";
import { InMemoryFileAdapter } from "../../../shared/testing/in-memory-file-adapter.fake.js";
import { registeredTools } from "../../../shared/testing/registered-tools.builder.js";
import { pickIntegration } from "../../../shared/testing/remove-project-plugin.builder.js";

type RecordRules = typeof registrationRecordRules;

type HostPortMaps = Parameters<typeof hostPortsOver>[0];

/** What a test names; everything else is the empty or in-memory default. */
export interface PluginRemoverParts {
  manifestRepo: ManifestRepository & ScopeRecords;
  fs?: FileReader & FileWriter;
  logger?: Logger;
  activators?: HostPortMaps["activators"];
  hostPluginRegistries?: HostPortMaps["pluginRegistries"];
  userSourceReferences?: Parameters<typeof sharedSourceReads>[0]["references"];
  marketplaceRegistry?: InstallationMarketplaceRegistry;
  userManifestRepo?: ManifestRepository & ScopeRecords & Lock;
  nativeMarketplaceSources?: HostPortMaps["sources"];
  records?: RecordRules;
  tools?: RegisteredCatalog;
}

function withdrawing(parts: Omit<PluginRemoverParts, "manifestRepo">, fs: FileReader & FileWriter) {
  return new WithdrawFromHost(
    fs,
    parts.logger ?? new CapturingLogger(),
    hostPortsOver({
      activators: parts.activators ?? new Map(),
      pluginRegistries: parts.hostPluginRegistries ?? new Map(),
      marketplaceRegistries: new Map(),
      sources: parts.nativeMarketplaceSources ?? new Map(),
    })
  );
}

export function pluginRemover(parts: PluginRemoverParts) {
  const fs = parts.fs ?? new InMemoryFileAdapter();
  const logger = parts.logger ?? new CapturingLogger();
  const removalClaims = pluginRemovalClaims(
    {
      ...machineOwnership(parts.userManifestRepo, fs),
      home: homeDirResolver()(),
      resolveCacheCandidate: (cacheRoot, relativeSegments, label) =>
        new ResolvePurgeCandidate(fs, logger).execute(cacheRoot, relativeSegments, label),
    },
    {
      ...sharedSourceReads({
        fs,
        platform: process.platform,
        references: lenientSourceReferences(parts.userSourceReferences, logger),
      }),
      frameworkMarketplaceName: FRAMEWORK_MARKETPLACE_NAME,
      marketplaceRegistry: parts.marketplaceRegistry,
    }
  );
  return new RemovePlugin({
    remove: new RemoveProjectPluginFiles(
      {
        fs,
        projectRepo: parts.manifestRepo,
        integration: pickIntegration(fs),
      },
      parts.tools ?? registeredTools()
    ),
    withdrawFromHost: withdrawing({ ...parts, logger }, fs),
    claims: removalClaims,
    environment: new InMemoryEnvironment(),
    records: { ...recordsOf(parts.manifestRepo), ...parts.records },
  });
}

/** The user-scope removal, under the machine home exactly as the composition binds it. */
export function userPluginRemover(
  parts: Omit<PluginRemoverParts, "manifestRepo"> & {
    userManifestRepo: Lock & ManifestRepository & ScopeRecords;
  }
) {
  const fs = parts.fs ?? new InMemoryFileAdapter();
  const logger = parts.logger ?? new CapturingLogger();
  const removal = new RemoveUserPlugin(
    {
      userRepo: parts.userManifestRepo,
      withdrawFromHost: claimedRefWithdrawal(withdrawing({ ...parts, logger }, fs)),
      userScopePluginFiles: userScopePluginFilesOf(fs, (plugin, tool, home) =>
        userScopeFilesSafeToDelete({ fs, logger, home }, plugin, tool)
      ),
    },
    registeredTools()
  );
  return underMachineHome(
    new RemoveMachinePlugin(removal, { ...recordsOf(parts.userManifestRepo), ...parts.records }),
    homeDirResolver()()
  );
}
