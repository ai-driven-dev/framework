import type { RecordAgentProviders } from "../../contexts/installation/application/agents/record-agent-providers.use-case.js";
import type { SetAgentModelsRequest } from "./set-agent-models.use-case.js";

/** Refuses what `SetAgentModels` would refuse, before anything is installed. */
export class CheckAgentModels {
  constructor(private readonly recordProviders: Pick<RecordAgentProviders, "execute">) {}

  async execute(options: SetAgentModelsRequest): Promise<void> {
    await this.recordProviders.execute({ ...options, dryRun: true });
  }
}
