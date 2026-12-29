import {
  type CatalogHostName,
  enabledEntryOf,
} from "../../contexts/host-registration/application/catalog-host-name.js";
import type { RegistrationRecordRules } from "../../contexts/host-registration/contract/registration-record-rules.js";
import { mergeCatalogueMarketplaces } from "../../contexts/host-registration/domain/record/catalogue-marketplaces.js";
import {
  isRefOnHost,
  refOnHostName,
} from "../../contexts/host-registration/domain/record/host-ref.js";
import { afterActivation } from "../../contexts/host-registration/domain/record/registration-projection.js";
import {
  hostNameOrAlias,
  isQualifiedRef,
  marketplaceOf,
  pluginRefsOf,
  refOf,
  refSelectedBy,
  refsOnHosts,
  registrationPreview,
  withoutMarketplace,
  withoutRef,
} from "../../contexts/host-registration/domain/record/registration-record.js";
import { withoutEnabledPlugin } from "../../contexts/host-registration/domain/settings-declaration.js";
import { AssertProjectMcpEntriesRemovable } from "../../contexts/installation/application/assert-project-mcp-entries-removable.use-case.js";
import { ReadMachineInstallation } from "../../contexts/installation/application/doctor/read-machine-installation.use-case.js";
import { InstallIdeConfig } from "../../contexts/installation/application/install/config/install-ide-config.use-case.js";
import { InstallRuntimeConfig } from "../../contexts/installation/application/install/config/install-runtime-config.use-case.js";
import { TrackedConfigFiles } from "../../contexts/installation/application/install/config/tracked-config-files.use-case.js";
import { PropagateAiSettingsToIde } from "../../contexts/installation/application/install/propagate-ai-settings-to-ide.use-case.js";
import { RunPostInstallPipeline } from "../../contexts/installation/application/install/run-post-install-pipeline.use-case.js";
import { ListInstalledRules } from "../../contexts/installation/application/list-installed-rules.use-case.js";
import { CacheBuiltMarketplace } from "../../contexts/installation/application/marketplace/cache-built-marketplace.use-case.js";
import type { FrameworkBuilds } from "../../contexts/installation/application/marketplace/framework-builds.js";
import { ProjectHooksMaterializer } from "../../contexts/installation/application/materialize/project-hooks-materializer.use-case.js";
import { AssertProjectPathWithinRoot } from "../../contexts/installation/application/ownership/assert-project-path-within-root.use-case.js";
import type { BuiltMaterializationDeps } from "../../contexts/installation/application/plugin/files/built-materialization-deps.js";
import { ListPlugins } from "../../contexts/installation/application/plugin/list-plugins.use-case.js";
import { AssertProjectIntegrationRemovable } from "../../contexts/installation/application/removal/assert-project-integration-removable.use-case.js";
import { PlanProjectMcpRemoval } from "../../contexts/installation/application/removal/plan-project-mcp-removal.use-case.js";
import { RemoveEnabledPlugin } from "../../contexts/installation/application/removal/project/remove-enabled-plugin.use-case.js";
import { UnlistProjectRules } from "../../contexts/installation/application/removal/project/unlist-project-rules.use-case.js";
import { WriteProjectMcpRewrite } from "../../contexts/installation/application/removal/project/write-project-mcp-rewrite.use-case.js";
import { RemoveProjectHooks } from "../../contexts/installation/application/removal/remove-project-hooks.use-case.js";
import { RemoveProjectIntegration } from "../../contexts/installation/application/removal/remove-project-integration.use-case.js";
import { UserScopePluginFiles } from "../../contexts/installation/application/removal/user-scope-plugin-files.js";
import { AssertProjectHooksRemovable } from "../../contexts/installation/application/shared/assert-project-hooks-removable.use-case.js";
import { AssertProjectHooksUnchanged } from "../../contexts/installation/application/shared/assert-project-hooks-unchanged.use-case.js";
import { DetectPluginDrift } from "../../contexts/installation/application/shared/detect-plugin-drift.use-case.js";
import { RemoveRecordedProjectHooks } from "../../contexts/installation/application/shared/remove-recorded-project-hooks.use-case.js";
import {
  type TrackedSharedSettings,
  trackedSharedSettings,
} from "../../contexts/installation/application/sync/tracked-shared-settings.js";
import { UpdateGitignore } from "../../contexts/installation/application/update-gitignore.use-case.js";
import type { ProjectSetupState } from "../../contexts/installation/contract/project-setup-state.js";
import { AgentModelStoreAdapter } from "../../contexts/installation/infrastructure/agent-model-store-adapter.js";
import type { AgentModelStore } from "../../contexts/installation/ports/agent-model-store.js";
import type { ManifestRepository } from "../../contexts/installation/ports/manifest-repository.js";
import type { UserScopePluginFileRemoval } from "../../contexts/installation/ports/user-scope/user-scope-plugin-files.js";
import { recordClaimRules } from "../../contexts/machine-claims/application/record/record-claim-rules.js";
import type { RecordClaimRules } from "../../contexts/machine-claims/contract/record-claim-rules.js";
import type {
  MachineRecords,
  ScopeRecordsRepository,
} from "../../contexts/machine-claims/ports/machine-manifest.js";
import { EnsureBuiltMarketplace } from "../../orchestration/marketplace/ensure-built-marketplace.use-case.js";
import { BundledAssetProviderAdapter } from "../../shared/infrastructure/asset-loader.js";
import { makeTemporaryDirectory } from "../../shared/infrastructure/file-adapter.js";
import type { FileReader } from "../../shared/ports/file-reader.js";
import type { FileWriter } from "../../shared/ports/file-writer.js";
import type { Logger } from "../../shared/ports/logger.js";
import type { Base } from "../shared.js";
import { catalogHostNamesOf } from "./host-registration.js";
import type { RegisteredCatalog } from "./tools.js";
import {
  createFrameworkBuildUseCase,
  createPluginTranslation,
  type FrameworkBuildDeps,
} from "./translate.js";

export function recordsOf(
  repository: ScopeRecordsRepository
): RegistrationRecordRules & RecordClaimRules & ScopeRecordsRepository {
  return {
    ...registrationRecordRules,
    loadRecords: () => repository.loadRecords(),
    saveRecords: (records: MachineRecords) => repository.saveRecords(records),
  };
}

export function projectSetupOf(manifestRepo: ManifestRepository): ProjectSetupState {
  return { isSetUp: async () => (await manifestRepo.load()) !== null };
}

export const registrationRecordRules: RegistrationRecordRules & RecordClaimRules = {
  pluginRefsOf,
  marketplaceOf,
  hostNameOrAlias,
  refOnHostName,
  isQualifiedRef,
  refSelectedBy,
  refOf,
  refsOnHosts,
  registrationPreview,
  withoutRef,
  afterActivation,
  ...recordClaimRules({
    marketplaceOf,
    isRefOnHost,
    withoutRef,
    withoutMarketplace,
    mergeCatalogueMarketplaces,
  }),
};

export function cacheBuildFor(
  tools: RegisteredCatalog,
  deps: FrameworkBuildDeps
): FrameworkBuilds["buildFor"] {
  return ({ target, mode, outDir, variant, overrides }) =>
    createFrameworkBuildUseCase(tools, deps, {
      target,
      mode,
      outDir,
      force: true,
      ...(variant === undefined ? {} : { provider: variant }),
      ...(overrides === undefined ? {} : { overrides }),
    });
}

/** A changed provider makes a cached build stale. */
export function frameworkBuildsOf(
  tools: RegisteredCatalog,
  buildFor: FrameworkBuilds["buildFor"],
  store: AgentModelStore
): FrameworkBuilds {
  return {
    variant: async (target) => {
      const id = tools.aiToolId(target);
      if (id === null || tools.aiProfile(id).agentModels() === null) return undefined;
      return (await store.loadChoices()).providers[id] ?? undefined;
    },
    tiers: tools.agentTiers(),
    overrides: async (target) => (await store.loadChoices()).overrides[target],
    buildFor,
  };
}

export function debugOnly(logger: Logger): Logger {
  return {
    debug: (message, cause) => logger.debug(message, cause),
    info: (message) => logger.debug(message),
    warn: (message, cause) => logger.debug(message, cause),
  };
}

function projectHooksOf(fs: FileReader & FileWriter) {
  const withinRoot = new AssertProjectPathWithinRoot(fs);
  const unchanged = new AssertProjectHooksUnchanged(fs, withinRoot);
  const removeRecorded = new RemoveRecordedProjectHooks({ fs, unchanged, withinRoot });
  const materializer = new ProjectHooksMaterializer(fs, unchanged, removeRecorded);
  return { withinRoot, unchanged, removeRecorded, materializer };
}

export function projectHooksMaterializerOf(fs: FileReader & FileWriter): ProjectHooksMaterializer {
  return projectHooksOf(fs).materializer;
}

/** Deleted only where `proven` allows. */
export function userScopePluginFilesOf(
  fs: FileReader & FileWriter,
  proven: UserScopePluginFileRemoval["proven"]
): UserScopePluginFiles {
  return new UserScopePluginFiles({ fs, platform: process.platform }, proven);
}

export function removeEnabledPluginOf(settings: TrackedSharedSettings, hostName: CatalogHostName) {
  return new RemoveEnabledPlugin(settings, withoutEnabledPlugin, enabledEntryOf(hostName));
}

export function projectIntegrationOf(
  fs: FileReader & FileWriter,
  settings: TrackedSharedSettings,
  hostName: CatalogHostName
) {
  const { withinRoot, unchanged, removeRecorded, materializer } = projectHooksOf(fs);
  const removeHooks = new RemoveProjectHooks(removeRecorded);
  const assertHooksRemovable = new AssertProjectHooksRemovable(unchanged);
  const plan = new PlanProjectMcpRemoval(fs, withinRoot);
  const enablement = removeEnabledPluginOf(settings, hostName);
  const unlistRules = new UnlistProjectRules(fs, withinRoot);
  const assertMcpRemovable = new AssertProjectMcpEntriesRemovable(plan);
  return {
    materializer,
    unchanged,
    removeRecorded,
    removeHooks,
    assertHooksRemovable,
    assertMcpRemovable,
    assertIntegration: new AssertProjectIntegrationRemovable(
      assertMcpRemovable,
      assertHooksRemovable,
      withinRoot
    ),
    removeIntegration: new RemoveProjectIntegration({
      plan,
      hooks: removeHooks,
      rules: unlistRules,
      write: new WriteProjectMcpRewrite(fs, withinRoot),
      enablement,
    }),
  };
}

function wireConfigInstallation(base: Base, assetProvider: BundledAssetProviderAdapter) {
  const { tools, fs, logger, manifestRepo } = base;
  const updateGitignore = new UpdateGitignore(fs);
  const runPostInstallPipeline = new RunPostInstallPipeline(manifestRepo, updateGitignore, tools);
  const trackedConfigFiles = new TrackedConfigFiles(fs, logger);
  const installRuntimeConfigUseCase = new InstallRuntimeConfig(
    { trackedConfigFiles, fs, assets: assetProvider, runPostInstallPipeline },
    tools
  );
  const installIdeConfig = new InstallIdeConfig(
    { trackedConfigFiles, assets: assetProvider, runPostInstallPipeline },
    tools
  );
  const propagateAiSettingsToIde = new PropagateAiSettingsToIde(
    { manifestRepo, trackedConfigFiles, runPostInstallPipeline, assetProvider },
    tools
  );
  return {
    updateGitignore,
    runPostInstallPipeline,
    installRuntimeConfigUseCase,
    installIdeConfig,
    propagateAiSettingsToIde,
  };
}

function wireBuiltMarketplace(base: Base, assetProvider: BundledAssetProviderAdapter) {
  const { tools, fs, logger, currentVersion, resolveMarketplaceUseCase } = base;
  // `force: true` is safe on an aidd-owned disposable cache; diagnostics are debug: it runs often.
  const frameworkBuildFor = cacheBuildFor(tools, {
    fs,
    assetProvider,
    logger: debugOnly(logger),
  });
  const agentModelStore = new AgentModelStoreAdapter(fs, base.userConfigDir);
  const frameworkBuilds = frameworkBuildsOf(tools, frameworkBuildFor, agentModelStore);
  const cacheBuiltMarketplace = new CacheBuiltMarketplace({
    fs,
    builds: frameworkBuilds,
    version: currentVersion,
    userCacheRoot: base.userConfigDir,
    createStagingDirectory: async () => (await makeTemporaryDirectory("aidd-built-")).path,
  });
  const ensureBuiltMarketplaceUseCase = new EnsureBuiltMarketplace(
    resolveMarketplaceUseCase,
    cacheBuiltMarketplace
  );
  return { agentModelStore, ensureBuiltMarketplaceUseCase, frameworkBuilds };
}

export function wireInstallation(base: Base) {
  const { tools, fs, manifestRepo, userManifestRepo, marketplaceRegistry } = base;
  const assetProvider = new BundledAssetProviderAdapter(tools);
  const { agentModelStore, ensureBuiltMarketplaceUseCase, frameworkBuilds } = wireBuiltMarketplace(
    base,
    assetProvider
  );
  // Restore re-materializes through the build: rewriting raw content would be drift.
  const builtMaterializationDeps: BuiltMaterializationDeps = {
    ensureBuilt: ensureBuiltMarketplaceUseCase,
    marketplaceRegistry,
    homedir: base.location.home,
    translate: createPluginTranslation(tools),
    platform: process.platform,
  };
  const sharedSettings = trackedSharedSettings({ fs });
  return {
    assetProvider,
    agentModelStore,
    sharedSettings,
    ensureBuiltMarketplaceUseCase,
    frameworkBuilds,
    ...wireConfigInstallation(base, assetProvider),
    listInstalledRules: new ListInstalledRules(fs, process.platform, tools),
    readMachineInstallation: new ReadMachineInstallation(userManifestRepo),
    listPlugins: new ListPlugins(manifestRepo, tools),
    builtMaterializationDeps,
    projectIntegration: projectIntegrationOf(fs, sharedSettings, catalogHostNamesOf(fs, tools)),
    detectPluginDriftUseCase: new DetectPluginDrift(fs, tools, base.location.home),
    registrationRecordRules,
  };
}

export type Installation = ReturnType<typeof wireInstallation>;
