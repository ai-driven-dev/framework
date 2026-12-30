import type { Command } from "commander";
import { agentModelsRequest } from "../../../contexts/tools/contract/agent-models-request.model.js";
import type { ToolCatalog } from "../../../contexts/tools/contract/tool-catalog.js";
import type {
  AgentModelsDecision,
  InstallWithAgentModels,
} from "../../../orchestration/agent-models/install-with-agent-models.use-case.js";
import type { RunSetup } from "../../../orchestration/setup/run-setup.use-case.js";
import {
  printDetectedContext,
  printNextSteps,
  printSetupOutcome,
  printWelcomeBanner,
} from "../../presenters/setup/setup.presenter.js";
import { reportNativeActivation } from "../../presenters/setup/sync.presenter.js";
import { reportAgentModels } from "../../presenters/tools/agent-models.presenter.js";
import type { Output } from "../../terminal/output.model.js";
import { type ContainerFactory, parseGlobalOptions } from "../menu/global-options.controller.js";
import { declareAgentModelOptions, requireAgentHosts } from "./setup-agent-flags.controller.js";
import {
  declareSetupOptions,
  globalSetupHelp,
  type SetupCatalog,
  type SetupCmdOptions,
} from "./setup-flags.controller.js";
import { buildSetupFlow, parseSetupRequest } from "./setup-request.controller.js";

export interface SetupContainer {
  setup: { runSetup: Pick<RunSetup, "execute"> };
  agentModels: { installWithAgentModels: Pick<InstallWithAgentModels, "execute"> };
}

interface SetupRun {
  verbose: boolean;
  output: Output;
  projectRoot: string;
  catalog: ToolCatalog;
  containerOf: ContainerFactory<SetupContainer>;
  cmdOptions: SetupCmdOptions;
}

/** Refused before anything is built or written. */
function parseAgentModels(
  run: SetupRun,
  aiTools: readonly string[]
): AgentModelsDecision | undefined {
  const { cmdOptions, catalog } = run;
  const keepSaved = cmdOptions.provider === undefined;
  if (keepSaved && cmdOptions.agentsOnly !== true && cmdOptions.model === undefined) {
    return undefined;
  }
  const { runnable, ...agents } = agentModelsRequest(
    { provider: cmdOptions.provider, models: cmdOptions.model },
    aiTools,
    catalog
  );
  const flag = !keepSaved
    ? "--provider"
    : cmdOptions.model === undefined
      ? "--agents-only"
      : "--model";
  requireAgentHosts(flag, { hosts: agents.hosts, runnable });
  return { ...agents, keepSaved };
}

async function runSetupAction(run: SetupRun): Promise<void> {
  const { verbose, output, projectRoot, catalog, containerOf, cmdOptions } = run;
  const request = parseSetupRequest(cmdOptions, output, catalog);
  const { interactive, catalogSwitch } = request;
  const flow = buildSetupFlow(run, request);
  const flagged = parseAgentModels(run, request.toolIds.aiTools);

  if (interactive) printWelcomeBanner(output);

  const container = await containerOf(
    projectRoot,
    { verbose, ...(catalogSwitch === undefined ? {} : { catalogSwitch }) },
    output
  );
  const { result, models } = await container.agentModels.installWithAgentModels.execute(
    {
      projectRoot: flow.projectRoot,
      scope: flow.scope,
      ...(flagged === undefined ? {} : { flagged }),
      interactive,
      ...(cmdOptions.agentsOnly === undefined ? {} : { agentsOnly: cmdOptions.agentsOnly }),
    },
    (toolsChosen) => container.setup.runSetup.execute(flow, toolsChosen)
  );

  if (interactive && result.context !== undefined) {
    printDetectedContext(output, result.context.describe());
  }
  printSetupOutcome(output, result, verbose);
  if (models !== undefined) {
    const { agentsOnly } = cmdOptions;
    reportAgentModels({ output, catalog, ...models.choice, main: models.main, agentsOnly });
  }
  if (interactive) printNextSteps(output, result.install.results.length > 0);
  reportNativeActivation(output, result.activation);
}

export function registerSetupCommand(
  program: Command,
  catalog: SetupCatalog,
  containerOf: ContainerFactory<SetupContainer>
): void {
  declareAgentModelOptions(declareSetupOptions(program.command("setup"), catalog), catalog)
    .description(
      "Set up or update the project to a correct state — bootstraps the whole project (marketplace, framework, tools, plugins); see `framework install`, which acts on the framework alone"
    )
    .addHelpText("after", () => globalSetupHelp(catalog))
    .action(async (cmdOptions: SetupCmdOptions) => {
      const { verbose, output, projectRoot } = parseGlobalOptions(program);
      await runSetupAction({ verbose, output, projectRoot, catalog, containerOf, cmdOptions });
    });
}
