import type {
  RecordAgentProviders,
  RecordAgentProvidersResult,
} from "../../contexts/installation/application/agents/record-agent-providers.use-case.js";
import type { RestoreAgentProviders } from "../../contexts/installation/application/agents/restore-agent-providers.use-case.js";
import type { Scope } from "../../shared/domain/scope.js";
import type { AiToolId } from "../../shared/domain/tool.js";
import type {
  AgentModelsChoice,
  ChooseAgentModels,
} from "../setup/steps/choose-agent-models.use-case.js";
import type { SetAgentModels, SetAgentModelsResult } from "./set-agent-models.use-case.js";

/** A choice of models, and whether each host keeps the provider saved for it. */
export interface AgentModelsDecision extends AgentModelsChoice {
  readonly keepSaved?: boolean;
}

export interface InstallWithAgentModelsRequest {
  readonly projectRoot: string;
  readonly scope: Scope;
  /** The main session's model and its saved restore state are left as they are. */
  readonly agentsOnly?: boolean;
  /** Given by flags: saved before anything is installed, so a refusal installs nothing. */
  readonly flagged?: AgentModelsDecision;
  /** With nothing flagged, the person is asked once the tools are chosen. */
  readonly interactive: boolean;
}

/** Called by the install once it knows the AI tools, before it installs them. */
export type ToolsChosen = (aiTools: readonly AiToolId[]) => Promise<void>;

export interface InstallWithAgentModelsDeps {
  readonly choose: Pick<ChooseAgentModels, "execute">;
  readonly recordProviders: Pick<RecordAgentProviders, "execute">;
  readonly restoreProviders: Pick<RestoreAgentProviders, "execute">;
  readonly setAgentModels: Pick<SetAgentModels, "execute">;
}

interface Saved {
  readonly choice: AgentModelsDecision;
  readonly recorded: RecordAgentProvidersResult;
}

/** The choice is saved once, before the install registers anything, so the install already
 * registers the catalog it calls for; an install that failed, or that a host refused, puts back
 * what the choice replaced. */
export class InstallWithAgentModels {
  constructor(private readonly deps: InstallWithAgentModelsDeps) {}

  async execute<Result extends { readonly activation: { readonly failed: boolean } }>(
    request: InstallWithAgentModelsRequest,
    install: (toolsChosen: ToolsChosen) => Promise<Result>
  ): Promise<{
    readonly result: Result;
    readonly models?: { readonly choice: AgentModelsDecision; readonly main: SetAgentModelsResult };
  }> {
    let saved = request.flagged === undefined ? undefined : await this.save(request.flagged);
    const toolsChosen: ToolsChosen = async (hosts) => {
      if (saved !== undefined || request.flagged !== undefined || !request.interactive) return;
      const choice = await this.deps.choose.execute({ hosts });
      if (choice !== undefined) saved = await this.save({ ...choice, keepSaved: false });
    };
    try {
      const result = await install(toolsChosen);
      if (saved === undefined) return { result };
      if (result.activation.failed) {
        await this.restore(saved);
        return { result };
      }
      return { result, models: { choice: saved.choice, main: await this.apply(request, saved) } };
    } catch (error) {
      if (saved !== undefined) await this.restore(saved);
      throw error;
    }
  }

  private async save(choice: AgentModelsDecision): Promise<Saved> {
    return { choice, recorded: await this.deps.recordProviders.execute(choice) };
  }

  /** `SetAgentModels` puts back what the choice replaced when its own rebuild fails. */
  private apply(
    { projectRoot, scope, agentsOnly }: InstallWithAgentModelsRequest,
    { choice, recorded }: Saved
  ): Promise<SetAgentModelsResult> {
    return this.deps.setAgentModels.execute({
      projectRoot,
      scope,
      ...choice,
      ...(agentsOnly === undefined ? {} : { agentsOnly }),
      recorded,
    });
  }

  private async restore({ recorded }: Saved): Promise<void> {
    await this.deps.restoreProviders.execute({
      providers: recorded.before,
      overrides: recorded.overridesBefore,
    });
  }
}
