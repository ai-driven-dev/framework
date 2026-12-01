import type { LoadSyncContext } from "../../../contexts/installation/application/sync/load-sync-context.use-case.js";
import { parsePluginSpec } from "../../../contexts/installation/contract/plugin-spec.js";
import type { Scope } from "../../../shared/domain/scope.js";
import { type ClaimsSource, claimsViewOf } from "./claims-view-of.js";
import type { ActivateHostTools } from "./host/activate-host-tools.use-case.js";
import type {
  LoadedSyncContext,
  RecordSyncActivation,
  RecordSyncActivationRequest,
} from "./record-sync-activation.use-case.js";
import type { SyncSettingsRequest, SyncSettingsResult } from "./sync-settings.js";
import type { SyncToolSettingsFiles } from "./sync-tool-settings-files.use-case.js";

const EMPTY_RESULT: SyncSettingsResult = {
  activated: [],
  registered: [],
  enabled: new Map(),
  binaryMissing: [],
  warnings: [],
  errors: [],
  failed: false,
};

export interface RunSettingsSyncDeps {
  readonly loadContext: Pick<LoadSyncContext, "execute">;
  readonly settingsFiles: Pick<SyncToolSettingsFiles, "execute">;
  readonly activateNativeTools: Pick<ActivateHostTools, "execute">;
  readonly recordActivation: Pick<RecordSyncActivation, "execute">;
  readonly claims: ClaimsSource;
}

function resultOf(activation: RecordSyncActivationRequest["activation"]): SyncSettingsResult {
  return {
    activated: [...activation.outcomes.keys(), ...activation.served.keys()],
    registered: registeredBy(activation),
    enabled: enabledBy(activation),
    binaryMissing: activation.binaryMissing,
    warnings: activation.warnings,
    errors: activation.errors,
    failed: activation.errors.length > 0,
  };
}

function registeredBy({ outcomes, served }: RecordSyncActivationRequest["activation"]) {
  const proved = [...outcomes].filter(([, { catalogClaims }]) => catalogClaims.length > 0);
  return [...proved.map(([toolId]) => toolId), ...served.keys()];
}

/** The plugin names each tool's host confirmed from the refs it enabled (`name@marketplace`),
 * and those its own server installed. */
function enabledBy({ outcomes, served }: RecordSyncActivationRequest["activation"]) {
  const enabled = new Map(served);
  for (const [toolId, { pluginRefs }] of outcomes) {
    enabled.set(
      toolId,
      pluginRefs.map((ref) => parsePluginSpec(ref).name)
    );
  }
  return enabled;
}

/** One settings sync, run under whatever lock the caller holds. */
export class RunSettingsSync {
  constructor(private readonly deps: RunSettingsSyncDeps) {}

  async execute(options: SyncSettingsRequest): Promise<SyncSettingsResult> {
    const { projectRoot } = options;
    const scope = options.scope ?? "project";
    const context = await this.deps.loadContext.execute({
      projectRoot,
      toolIds: options.toolIds,
      recreateFrameworkIfMissing: options.recreateFrameworkIfMissing,
      scope,
      marketplaceNames: options.marketplaceNames,
    });
    if (context === null) return EMPTY_RESULT;
    const { manifest, marketplaces } = context;
    // A user-scope run lands nothing under `projectRoot`, so no project settings file mirrors it.
    await this.saveWhenProjectMirrored(scope, context, () =>
      this.deps.settingsFiles.execute({
        kind: "project-tools",
        projectRoot,
        manifest,
        marketplaces,
        toolIds: context.toolIds,
      })
    );
    const activation = await this.activate({ options, scope, context });
    await this.saveWhenProjectMirrored(scope, context, () =>
      this.deps.settingsFiles.execute({
        kind: "proven-plugins",
        projectRoot,
        manifest,
        marketplaces,
        outcomes: activation.outcomes,
      })
    );
    await this.deps.recordActivation.execute({ options, scope, context, activation });
    return resultOf(activation);
  }

  private activate(run: Omit<RecordSyncActivationRequest, "activation">) {
    const { options, scope, context } = run;
    return this.deps.activateNativeTools.execute({
      projectRoot: options.projectRoot,
      context,
      claims: (toolId) => claimsViewOf(context.records, toolId, this.deps.claims),
      scope,
      enablePlugins: options.enablePlugins ?? [],
    });
  }

  private async saveWhenProjectMirrored(
    scope: Scope,
    context: LoadedSyncContext,
    mirror: () => Promise<boolean>
  ): Promise<void> {
    if (scope === "project" && (await mirror())) await context.save();
  }
}
