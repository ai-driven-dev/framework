import type { Command } from "commander";
import { agentModelsRequest } from "../../../contexts/tools/contract/agent-models-request.model.js";
import type { ToolCatalog } from "../../../contexts/tools/contract/tool-catalog.js";
import type { InstallWithAgentModels } from "../../../orchestration/agent-models/install-with-agent-models.use-case.js";
import type { SetAgentModels } from "../../../orchestration/agent-models/set-agent-models.use-case.js";
import type { RunSetup } from "../../../orchestration/setup/run-setup.use-case.js";
import type { SetupResult } from "../../../orchestration/setup/setup-flow.js";
import type { SetupFlow } from "../../../orchestration/setup/setup-flow.model.js";
import type { ChooseAgentModels } from "../../../orchestration/setup/steps/choose-agent-models.use-case.js";
import type { Scope } from "../../../shared/domain/scope.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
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
  agentModels: {
    setAgentModels: Pick<SetAgentModels, "execute">;
    installWithAgentModels: Pick<InstallWithAgentModels, "execute">;
    chooseAgentModels: Pick<ChooseAgentModels, "execute">;
  };
}

interface SetupRun {
  verbose: boolean;
  output: Output;
  projectRoot: string;
  catalog: ToolCatalog;
  containerOf: ContainerFactory<SetupContainer>;
  cmdOptions: SetupCmdOptions;
}

interface AgentModelsChoice {
  hosts: readonly AiToolId[];
  provider: string | undefined;
  overrides?: Readonly<Record<string, string>> | undefined;
  /** No provider named: each host keeps the one saved for it. */
  keepSaved: boolean;
}

/** Refused before anything is built or written. */
function parseAgentModels(
  run: SetupRun,
  aiTools: readonly string[]
): AgentModelsChoice | undefined {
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

/** A flagged choice is saved first, so the install registers the catalog it calls for; one
 * refused by what is saved fails before the install writes anything. */
function installWith(
  container: SetupContainer,
  { flow, agents }: { flow: SetupFlow; agents: AgentModelsChoice | undefined }
): Promise<SetupResult> {
  const install = () => container.setup.runSetup.execute(flow);
  if (agents === undefined) return install();
  const request = { projectRoot: flow.projectRoot, ...agents, scope: flow.scope };
  return container.agentModels.installWithAgentModels.execute(request, install);
}

/** A failed install leaves the provider and the main session's model as they were. */
async function setAgentModels(
  run: SetupRun,
  container: SetupContainer,
  { agents, scope }: { agents: AgentModelsChoice; scope: Scope | undefined }
): Promise<void> {
  const { output, projectRoot, catalog, cmdOptions } = run;
  const { agentsOnly } = cmdOptions;
  const main = await container.agentModels.setAgentModels.execute({
    projectRoot,
    ...agents,
    scope: scope ?? "project",
    agentsOnly,
  });
  reportAgentModels({ output, catalog, ...agents, main, agentsOnly });
}

/** Asked once the tools are known, and only of a person who gave no flag. */
async function askAgentModels(
  container: SetupContainer,
  {
    interactive,
    result,
    catalog,
  }: { interactive: boolean; result: SetupResult; catalog: ToolCatalog }
): Promise<AgentModelsChoice | undefined> {
  if (!interactive) return undefined;
  const chosen = await container.agentModels.chooseAgentModels.execute({
    hosts: result.install.results.map(({ toolId }) => toolId).filter((id) => catalog.isAiTool(id)),
  });
  return chosen === undefined ? undefined : { ...chosen, keepSaved: false };
}

async function runSetupAction(run: SetupRun): Promise<void> {
  const { verbose, output, projectRoot, catalog, containerOf, cmdOptions } = run;
  const request = parseSetupRequest(cmdOptions, output, catalog);
  const { interactive, scope, catalogSwitch } = request;
  const flow = buildSetupFlow(run, request);
  const flagged = parseAgentModels(run, request.toolIds.aiTools);

  if (interactive) printWelcomeBanner(output);

  const container = await containerOf(
    projectRoot,
    { verbose, ...(catalogSwitch === undefined ? {} : { catalogSwitch }) },
    output
  );
  const result = await installWith(container, { flow, agents: flagged });

  if (interactive && result.context !== undefined) {
    printDetectedContext(output, result.context.describe());
  }
  printSetupOutcome(output, result, verbose);
  const agents = result.activation.failed
    ? undefined
    : (flagged ?? (await askAgentModels(container, { interactive, result, catalog })));
  if (agents !== undefined) await setAgentModels(run, container, { agents, scope });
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
