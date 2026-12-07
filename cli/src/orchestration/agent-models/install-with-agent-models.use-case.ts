import type { RecordAgentProviders } from "../../contexts/installation/application/agents/record-agent-providers.use-case.js";
import type { RestoreAgentProviders } from "../../contexts/installation/application/agents/restore-agent-providers.use-case.js";
import type { SetAgentModelsRequest } from "./set-agent-models.use-case.js";

export interface InstallWithAgentModelsDeps {
  readonly recordProviders: Pick<RecordAgentProviders, "execute">;
  readonly restoreProviders: Pick<RestoreAgentProviders, "execute">;
}

/** The choice is saved before the install, so the install already registers the catalog it calls
 * for; what `SetAgentModels` would refuse is refused before anything is installed, and an install
 * that failed, or that a host refused, puts back what was saved. */
export class InstallWithAgentModels {
  constructor(private readonly deps: InstallWithAgentModelsDeps) {}

  async execute<Result extends { readonly activation: { readonly failed: boolean } }>(
    options: SetAgentModelsRequest,
    install: () => Promise<Result>
  ): Promise<Result> {
    const { before, overridesBefore } = await this.deps.recordProviders.execute(options);
    const restore = () =>
      this.deps.restoreProviders.execute({ providers: before, overrides: overridesBefore });
    let result: Result;
    try {
      result = await install();
    } catch (error) {
      await restore();
      throw error;
    }
    if (result.activation.failed) await restore();
    return result;
  }
}
