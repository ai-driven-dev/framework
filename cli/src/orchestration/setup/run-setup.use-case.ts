import type { ToolsChosen } from "../agent-models/install-with-agent-models.use-case.js";
import { UserScopeUnavailableError } from "../orchestration.error.js";
import type { SyncSettings } from "../sync/settings/sync-settings.use-case.js";
import type { SetupResult } from "./setup-flow.js";
import type { SetupFlow } from "./setup-flow.model.js";
import type { SetupMachineScope } from "./setup-machine-scope.use-case.js";
import type { ChoosePlugins } from "./steps/choose-plugins.use-case.js";
import type { InstallSetupTools } from "./steps/install-setup-tools.use-case.js";
import type { PrepareSetupProject } from "./steps/prepare-setup-project.use-case.js";

/** `machineScope` serves a machine-scope flow; absent, `execute` refuses it. */
export class RunSetup {
  constructor(
    private readonly prepare: Pick<PrepareSetupProject, "execute">,
    private readonly installTools: Pick<InstallSetupTools, "execute">,
    private readonly choosePlugins: Pick<ChoosePlugins, "execute">,
    private readonly syncSettings: Pick<SyncSettings, "execute">,
    private readonly machineScope: Pick<SetupMachineScope, "execute"> | undefined
  ) {}

  /** `toolsChosen` hears the AI tools before any is installed. */
  async execute(flow: SetupFlow, toolsChosen?: ToolsChosen): Promise<SetupResult> {
    if (flow.scope === "user") {
      await toolsChosen?.(flow.aiTools);
      return this.runMachineScope(flow);
    }
    const { context, isNew, claimSource } = await this.prepare.execute(flow);
    const install = await this.installTools.execute({
      flow,
      context,
      ...(toolsChosen === undefined ? {} : { toolsChosen }),
    });
    if (flow.registerDefaultMarketplace) await this.promptPlugins(flow);
    await claimSource?.();
    const activation = await this.syncSettings.execute({ projectRoot: flow.projectRoot });
    return { kind: isNew ? "initialized" : "up-to-date", install, activation, context };
  }

  private async runMachineScope(flow: SetupFlow): Promise<SetupResult> {
    if (this.machineScope === undefined) throw new UserScopeUnavailableError();
    return this.machineScope.execute(flow);
  }

  private async promptPlugins(flow: SetupFlow): Promise<void> {
    await this.choosePlugins.execute({
      projectRoot: flow.projectRoot,
      mode: flow.pluginMode,
      pluginNames: [...flow.pluginNames],
      interactive: flow.interactive,
    });
  }
}
