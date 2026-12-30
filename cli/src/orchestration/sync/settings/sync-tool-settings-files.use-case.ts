import type { HostRegistrationOutcome } from "../../../contexts/host-registration/application/register/registration-outcome.js";
import type {
  EnabledPluginRefs,
  MarketplaceRegistrationAnswers,
  NativeHostCatalog,
} from "../../../contexts/host-registration/contract/native-registration-spec.js";
import type { TrackedSharedSettings } from "../../../contexts/installation/application/sync/tracked-shared-settings.js";
import type { AiToolId, ToolId } from "../../../shared/domain/tool.js";
import type { BuildMarketplaceForTool } from "./build-marketplace-for-tool.use-case.js";
import type {
  RefRules,
  SettingsDeclarationRules,
  SyncedManifest,
  SyncedMarketplaces,
} from "./plugin-refs-run.js";

interface SyncRun {
  readonly projectRoot: string;
  readonly manifest: SyncedManifest;
  readonly marketplaces: SyncedMarketplaces;
}

interface ToolSettings extends SyncRun {
  readonly toolId: AiToolId;
  readonly settings: MarketplaceRegistrationAnswers;
}

/** `proven-plugins` is only refs the host proved; `project-tools` never needs host proof. */
export type SyncToolSettingsFilesRequest =
  | (SyncRun & { readonly kind: "project-tools"; readonly toolIds: readonly ToolId[] })
  | (SyncRun & {
      readonly kind: "proven-plugins";
      readonly outcomes: ReadonlyMap<ToolId, HostRegistrationOutcome>;
    });

export interface SyncToolSettingsFilesDeps {
  readonly tracked: TrackedSharedSettings;
  readonly buildMarketplace: BuildMarketplaceForTool;
  readonly declaration: SettingsDeclarationRules;
  readonly refs: RefRules;
}

export class SyncToolSettingsFiles {
  constructor(
    private readonly deps: SyncToolSettingsFilesDeps,
    private readonly tools: NativeHostCatalog
  ) {}

  execute(request: SyncToolSettingsFilesRequest): Promise<boolean> {
    return request.kind === "project-tools"
      ? this.syncProjectTools(request)
      : this.syncProvenPlugins(request);
  }

  private async syncProjectTools(
    run: SyncRun & { readonly toolIds: readonly ToolId[] }
  ): Promise<boolean> {
    let anyToolUpdated = false;
    for (const toolId of run.toolIds) {
      const target = this.targetOf(toolId, this.deps.declaration.registersBySettingsFile);
      const updated = target !== null && (await this.syncToolSettings({ ...run, ...target }));
      anyToolUpdated = updated || anyToolUpdated;
    }
    return anyToolUpdated;
  }

  private async syncProvenPlugins(
    run: SyncRun & { readonly outcomes: ReadonlyMap<ToolId, HostRegistrationOutcome> }
  ): Promise<boolean> {
    let declarativeChanged = false;
    for (const [toolId, outcome] of run.outcomes) {
      const target = this.targetOf(toolId, this.deps.declaration.registersByProvenRefs);
      if (target === null) continue;
      const provenRefs = this.deps.refs.refsOnHosts(
        { pluginRefs: outcome.pluginRefs },
        [],
        outcome.marketplaces.map((entry) => entry.hostName)
      );
      if (
        provenRefs.length > 0 &&
        (await this.enablePlugins({ ...run, ...target }, { add: provenRefs, drop: [] }))
      )
        declarativeChanged = true;
    }
    return declarativeChanged;
  }

  private targetOf(
    toolId: ToolId,
    wanted: (settings: MarketplaceRegistrationAnswers) => boolean
  ): { toolId: AiToolId; settings: MarketplaceRegistrationAnswers } | null {
    const profile = this.tools.aiProfileIfAny(toolId);
    const settings = profile?.marketplaceRegistration();
    if (profile == null || settings == null) return null;
    return wanted(settings) ? { toolId: profile.toolId, settings } : null;
  }

  private async syncToolSettings(target: ToolSettings): Promise<boolean> {
    const hostNames = await this.buildMarketplaces(target);
    const marketplaceChanged = await this.evictMarketplaces(target);
    const pluginsChanged = await this.enablePlugins(target, this.refsToEnable(target, hostNames));
    return marketplaceChanged || pluginsChanged;
  }

  // Building the tree is this CLI's job whoever registers it: an absent tool may appear later.
  // Keyed by the name the host registers a catalog under, never aidd's alias for it.
  private async buildMarketplaces(target: ToolSettings): Promise<Map<string, string>> {
    const { marketplaces, settings } = target;
    const hostNames = new Map<string, string>();
    for (const m of marketplaces) {
      // No `held`, so the answer is a tree this CLI built, never a hosted catalog.
      const built = await this.deps.buildMarketplace.execute({ ...target, marketplace: m });
      const hostName =
        typeof built === "string" &&
        (await this.deps.declaration.hostNameOf(target.toolId, m.name, built));
      if (hostName && settings.declaresMarketplace(m)) hostNames.set(m.name, hostName);
    }
    return hostNames;
  }

  // The key kept an absolute path in a committed file: remove it and re-hash so projects follow.
  private async evictMarketplaces(target: ToolSettings): Promise<boolean> {
    const without = this.deps.declaration.withoutMarketplaces(
      await this.read(target),
      target.settings.marketplacesKey()
    );
    if (without === null) return false;
    await this.write(target, without);
    return true;
  }

  private async enablePlugins(target: ToolSettings, refs: EnabledPluginRefs): Promise<boolean> {
    const enabled = this.deps.declaration.withEnabledPlugins(
      await this.read(target),
      target.settings.enabledPluginsKey(),
      refs
    );
    if (enabled === null) return false;
    await this.write(target, enabled);
    return true;
  }

  private refsToEnable(
    { toolId, manifest, marketplaces }: ToolSettings,
    hostNames: ReadonlyMap<string, string>
  ): EnabledPluginRefs {
    const { declaredRefs, supersededRefs } = this.deps.declaration;
    const recorded = manifest
      .getRecordedPlugins(toolId)
      .map((r) => ({ plugin: r.plugin.name, marketplace: r.marketplace }));
    return {
      add: declaredRefs(recorded, marketplaces, (m) => hostNames.get(m.name) ?? null),
      drop: supersededRefs(recorded, hostNames),
    };
  }

  private read({ projectRoot, settings }: ToolSettings): Promise<Record<string, unknown>> {
    return this.deps.tracked.read(projectRoot, settings.sharedSettingsFile());
  }

  private write(
    { projectRoot, settings }: ToolSettings,
    json: Record<string, unknown>
  ): Promise<void> {
    return this.deps.tracked.write(projectRoot, settings.sharedSettingsFile(), json);
  }
}
