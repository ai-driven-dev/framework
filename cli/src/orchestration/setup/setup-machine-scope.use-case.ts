import type { ConfigureMachineScope } from "../../contexts/installation/application/install/configure-machine-scope.use-case.js";
import type { InstallToolsResult } from "../../contexts/installation/application/install/install-tools.use-case.js";
import type { ToolId } from "../../shared/domain/tool.js";
import type { SyncSettingsResult } from "../sync/settings/sync-settings.js";
import type {
  InstallGlobalPlugins,
  InstallGlobalPluginsResult,
} from "./install-global-plugins.use-case.js";
import type { ResolveSetupSource } from "./resolve-setup-source.use-case.js";
import type { RegisterFrameworkSource, SetupResult } from "./setup-flow.js";
import type { SetupFlow } from "./setup-flow.model.js";

/** Which manifest it works on is not this scenario's: composition binds it. */
export type SyncMachineScope = (options: {
  readonly projectRoot: string;
  readonly toolIds: SetupFlow["aiTools"];
  readonly enablePlugins: readonly string[];
}) => Promise<SyncSettingsResult>;

export interface SetupMachineScopeDeps {
  readonly configureMachineScope: Pick<ConfigureMachineScope, "execute">;
  readonly resolveSource: Pick<ResolveSetupSource, "execute">;
  readonly register: RegisterFrameworkSource;
  readonly syncMachineScope: SyncMachineScope;
  readonly installPlugins: Pick<InstallGlobalPlugins, "execute">;
}

/** Records no shared-source reference: a `--scope user` run has no project manifest for a later `clean` to read the claim back from, so one recorded here could never be decremented. */
export class SetupMachineScope {
  constructor(private readonly deps: SetupMachineScopeDeps) {}

  async execute(flow: SetupFlow): Promise<SetupResult> {
    const source = await this.deps.resolveSource.execute(flow);
    return this.deps.configureMachineScope.execute({
      toolIds: flow.aiTools,
      whileHeld: (isNew) => this.executeLocked(flow, source, isNew),
    });
  }

  private async executeLocked(
    flow: SetupFlow,
    source: Awaited<ReturnType<ResolveSetupSource["execute"]>>,
    isNew: boolean
  ): Promise<SetupResult> {
    await this.deps.register(flow, source);
    const { plugins, copied } = await this.installGlobalPlugins(flow);
    const activation = await this.deps.syncMachineScope({
      projectRoot: flow.projectRoot,
      toolIds: flow.aiTools,
      enablePlugins: plugins,
    });
    const install: InstallToolsResult = { results: [] };
    const globalPluginsByTool = installedBy(flow.aiTools, { plugins, copied, activation });
    const outcome = {
      install,
      activation,
      context: undefined,
      globalPlugins: plugins,
      globalPluginsByTool,
      globalRegistered: isRegistered(flow.aiTools, activation),
    };
    return isNew ? { kind: "initialized", ...outcome } : { kind: "up-to-date", ...outcome };
  }

  private installGlobalPlugins(flow: SetupFlow): Promise<InstallGlobalPluginsResult> {
    return this.deps.installPlugins.execute({
      projectRoot: flow.projectRoot,
      toolIds: flow.aiTools,
      mode: flow.pluginMode,
      pluginNames: flow.pluginNames,
    });
  }
}

/** A tool a host drives holds what the host confirmed, and nothing when its registration was refused or left untouched; a tool no host drives holds the files copied for it. */
function installedBy(
  toolIds: readonly ToolId[],
  run: {
    plugins: readonly string[];
    copied: InstallGlobalPluginsResult["copied"];
    activation: SyncSettingsResult;
  }
): ReadonlyMap<ToolId, readonly string[]> {
  const { plugins, copied, activation } = run;
  const { driven } = hostsOf(activation);
  const installed = new Map<ToolId, readonly string[]>();
  for (const toolId of toolIds) {
    const held = (driven.has(toolId) ? activation.enabled : copied).get(toolId) ?? [];
    const chosen = held.filter((name) => plugins.includes(name));
    if (chosen.length > 0) installed.set(toolId, chosen);
  }
  return installed;
}

/** `ran` those whose CLI ran or refused the run, `driven` those and the ones whose CLI is missing. */
function hostsOf(activation: SyncSettingsResult) {
  const ran = new Set<string>([...activation.activated, ...activation.errors.map((e) => e.scope)]);
  const driven = new Set<string>([...ran, ...activation.binaryMissing.map((m) => m.toolId)]);
  return { ran, driven };
}

/** A host whose CLI is missing refused nothing: its own warning says so. */
function isRegistered(toolIds: readonly ToolId[], activation: SyncSettingsResult): boolean {
  const { ran } = hostsOf(activation);
  return toolIds.some((toolId) => !ran.has(toolId) || activation.registered.includes(toolId));
}
