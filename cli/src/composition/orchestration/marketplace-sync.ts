import { FRAMEWORK_MARKETPLACE_NAME } from "../../contexts/distribution/contract/marketplace.js";
import { hostPortsOver } from "../../contexts/host-registration/application/host-ports-over.js";
import { PlanRefsToEnable } from "../../contexts/host-registration/application/register/plan-refs-to-enable.use-case.js";
import { RecordNativeRegistrations } from "../../contexts/host-registration/application/register/record-native-registrations.use-case.js";
import { RegisterPluginWithHost } from "../../contexts/host-registration/application/register/register-plugin-with-host.use-case.js";
import type { CatalogSwitchConsent } from "../../contexts/host-registration/application/register/registration-run.js";
import { ResolveNativeHost } from "../../contexts/host-registration/application/register/resolve-native-host.use-case.js";
import {
  LoadSyncContext,
  syncScopesOf,
} from "../../contexts/installation/application/sync/load-sync-context.use-case.js";
import { RecordActivation } from "../../contexts/installation/application/sync/record-activation.use-case.js";
import { Manifest } from "../../contexts/installation/domain/manifest.js";
import { RecordMachineClaims } from "../../contexts/machine-claims/application/record/record-machine-claims.use-case.js";
import { ResolvePurgeCandidate } from "../../contexts/machine-claims/application/resolve-purge-candidate.use-case.js";
import { RecordSourceReference } from "../../contexts/machine-claims/application/shared-source/record-source-reference.use-case.js";
import { ResolveReferenceRoot } from "../../contexts/machine-claims/application/shared-source/resolve-reference-root.use-case.js";
import { SharedFrameworkSource } from "../../contexts/machine-claims/application/shared-source/shared-framework-source.use-case.js";
import { ActivateNativeTools } from "../../orchestration/sync/settings/activate-native-tools.use-case.js";
import { BuildMarketplaceForTool } from "../../orchestration/sync/settings/build-marketplace-for-tool.use-case.js";
import type { ClaimsSource } from "../../orchestration/sync/settings/claims-view-of.js";
import { ActivateHostTools } from "../../orchestration/sync/settings/host/activate-host-tools.use-case.js";
import { RecordSyncActivation } from "../../orchestration/sync/settings/record-sync-activation.use-case.js";
import { RunSettingsSync } from "../../orchestration/sync/settings/run-settings-sync.use-case.js";
import { SyncNativeActivation } from "../../orchestration/sync/settings/sync-native-activation.use-case.js";
import { SyncSettings } from "../../orchestration/sync/settings/sync-settings.use-case.js";
import { SyncToolSettingsFiles } from "../../orchestration/sync/settings/sync-tool-settings-files.use-case.js";
import { catalogReaders, settingsDeclaration } from "../contexts/host-registration.js";
import { type Installation, recordsOf } from "../contexts/installation.js";
import { lenientSourceReferences } from "../contexts/machine-claims.js";
import type { Base } from "../shared.js";
import { userConfigDir } from "../user-config-dir.js";

/** Only a run that asked or was told yes may remove a catalog whose removal loses plugin data. */
export function catalogSwitchConsent(
  base: Pick<Base, "catalogSwitch" | "prompter">
): CatalogSwitchConsent {
  if (base.catalogSwitch === "yes") return async () => true;
  if (base.catalogSwitch === "ask") return (question) => base.prompter.confirm(question, false);
  return async () => false;
}

function nativeActivationOf(
  base: Base,
  inst: Installation,
  build: BuildMarketplaceForTool
): ActivateHostTools {
  const { tools, fs, logger } = base;
  const { claimedRefs } = inst.registrationRecordRules;
  const native = new ActivateNativeTools({
    registerPluginWithHost: new RegisterPluginWithHost({
      fs,
      catalogs: catalogReaders(fs),
      nativeHosts: new ResolveNativeHost(
        hostPortsOver({
          activators: base.nativePluginActivators,
          marketplaceRegistries: base.hostMarketplaceRegistries,
          pluginRegistries: base.hostPluginRegistries,
          sources: base.nativeSources,
        }),
        tools
      ),
      platform: process.platform,
    }),
    buildMarketplace: build,
    logger,
    marketplace: { userCacheRoot: userConfigDir, consentToSwitch: catalogSwitchConsent(base) },
    planRefs: new PlanRefsToEnable({ frameworkName: FRAMEWORK_MARKETPLACE_NAME, claimedRefs }),
  });
  return new ActivateHostTools({
    native,
    serverPlugins: base.syncServerPlugins,
    buildMarketplace: build,
    logger,
    frameworkName: FRAMEWORK_MARKETPLACE_NAME,
  });
}

interface SyncSources {
  buildMarketplaceForTool: BuildMarketplaceForTool;
  recordSourceReference: RecordSourceReference;
}

function settingsFilesOf(
  base: Base,
  inst: Installation,
  buildMarketplace: BuildMarketplaceForTool
): SyncToolSettingsFiles {
  const refs = inst.registrationRecordRules;
  return new SyncToolSettingsFiles(
    { tracked: inst.sharedSettings, buildMarketplace, declaration: settingsDeclaration, refs },
    base.tools
  );
}

function syncSettingsOf(base: Base, inst: Installation, sources: SyncSources): SyncSettings {
  return new SyncSettings(runSettingsSyncOf(base, inst, sources), base.userManifestRepo);
}

function claimsSourceOf(base: Base, inst: Installation): ClaimsSource {
  const { manifestRepo, userManifestRepo } = base;
  return {
    claimedRefs: inst.registrationRecordRules.claimedRefs,
    machine: () => userManifestRepo.loadRecords(),
    persistedProject: () => manifestRepo.loadRecords(),
  };
}

function runSettingsSyncOf(base: Base, inst: Installation, sources: SyncSources): RunSettingsSync {
  const { tools, fs, logger, manifestRepo, userManifestRepo } = base;
  const { buildMarketplaceForTool, recordSourceReference } = sources;
  const { marketplaceRegistry, registerFrameworkMarketplace } = base;
  const { registrationRecordRules } = inst;
  return new RunSettingsSync({
    loadContext: new LoadSyncContext({
      scopes: syncScopesOf(
        { manifestRepo, records: recordsOf(manifestRepo) },
        { manifestRepo: userManifestRepo, records: recordsOf(userManifestRepo) }
      ),
      marketplaceRegistry,
      frameworkMarketplaceName: FRAMEWORK_MARKETPLACE_NAME,
      marketplaceRegisterFrameworkUseCase: registerFrameworkMarketplace,
    }),
    settingsFiles: settingsFilesOf(base, inst, buildMarketplaceForTool),
    activateNativeTools: nativeActivationOf(base, inst, buildMarketplaceForTool),
    recordActivation: new RecordSyncActivation({
      recordActivation: new RecordActivation({ fs }, tools),
      machineClaims: new RecordMachineClaims(
        {
          fs,
          userManifestRepo,
          emptyManifest: Manifest.create,
          mergeClaims: registrationRecordRules.mergeCatalogueClaims,
        },
        tools
      ),
      sharedSource: new SharedFrameworkSource({
        fs,
        logger,
        recordReference: recordSourceReference,
        purgeCache: new ResolvePurgeCandidate(fs, logger),
        frameworkMarketplaceName: FRAMEWORK_MARKETPLACE_NAME,
      }),
      recordRegistrations: new RecordNativeRegistrations(tools),
    }),
    claims: claimsSourceOf(base, inst),
  });
}

export function wireMarketplaceSync(base: Base, inst: Installation) {
  const { tools, fs, logger, currentVersion } = base;
  const { ensureBuiltMarketplaceUseCase, frameworkBuilds } = inst;
  const buildMarketplaceForTool = new BuildMarketplaceForTool(
    ensureBuiltMarketplaceUseCase,
    logger,
    tools,
    { choices: frameworkBuilds, locate: base.locateHostedVariant }
  );
  const recordSourceReference = new RecordSourceReference({
    resolveReferenceRoot: new ResolveReferenceRoot(fs),
    currentVersion,
    frameworkMarketplaceName: FRAMEWORK_MARKETPLACE_NAME,
    userSourceReferences: lenientSourceReferences(base.userSourceReferences, logger),
  });
  const syncSettings = syncSettingsOf(base, inst, {
    buildMarketplaceForTool,
    recordSourceReference,
  });
  return {
    recordSourceReference,
    syncSettings,
    syncNativeActivation: new SyncNativeActivation(
      syncSettings,
      tools
        .inHelpOrder("ai")
        .filter((toolId) => tools.aiProfile(toolId).pluginServer() !== undefined)
    ),
  };
}
