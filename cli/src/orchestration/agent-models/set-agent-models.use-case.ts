import type {
  MainSessionModels,
  MainSessionModelsResult,
} from "../../contexts/installation/application/agents/main-session-models.use-case.js";
import type {
  RecordAgentProviders,
  RecordAgentProvidersResult,
} from "../../contexts/installation/application/agents/record-agent-providers.use-case.js";
import type { RestoreAgentProviders } from "../../contexts/installation/application/agents/restore-agent-providers.use-case.js";
import type { TierOverrides } from "../../contexts/tools/contract/tool-profile.js";
import type { Scope } from "../../shared/domain/scope.js";
import type { AiToolId } from "../../shared/domain/tool.js";
import type { RefreshAgentPlugins } from "./refresh-agent-plugins.use-case.js";

export interface SetAgentModelsRequest {
  readonly projectRoot: string;
  readonly hosts: readonly AiToolId[];
  /** Absent, the hosts go back to the IDE's model. */
  readonly provider?: string;
  /** `"user"` also refreshes `setup --global`'s install; provider and main model are global. */
  readonly scope: Scope;
  /** The main session's model and the record of what it replaced are left as they are. */
  readonly agentsOnly?: boolean;
  readonly keepSaved?: boolean;
  readonly overrides?: TierOverrides;
  /** The choice saved ahead of an install: it is not saved again, and a failure puts back what it
   * replaced. */
  readonly recorded?: RecordAgentProvidersResult;
}

export interface SetAgentModelsResult extends MainSessionModelsResult {
  readonly reinstalled: readonly string[];
  readonly chosen: ReadonlyMap<string, string>;
}

export interface SetAgentModelsDeps {
  readonly recordProviders: Pick<RecordAgentProviders, "execute">;
  readonly restoreProviders: Pick<RestoreAgentProviders, "execute">;
  readonly mainSessions: Pick<MainSessionModels, "execute">;
  readonly refresh: Pick<RefreshAgentPlugins, "execute">;
}

/** The provider is recorded before the re-install so every later build applies it. */
export class SetAgentModels {
  constructor(private readonly deps: SetAgentModelsDeps) {}

  async execute(options: SetAgentModelsRequest): Promise<SetAgentModelsResult> {
    const { chosen, before, overridesBefore } =
      options.recorded ?? (await this.deps.recordProviders.execute(options));
    let reinstalled: readonly string[];
    try {
      reinstalled = await this.deps.refresh.execute(options);
    } catch (error) {
      // A rebuild that failed leaves the machine on the provider it had.
      await this.deps.restoreProviders.execute({ providers: before, overrides: overridesBefore });
      throw error;
    }
    return {
      reinstalled,
      chosen,
      ...(options.agentsOnly === true
        ? { changed: [], skipped: [] }
        : await this.deps.mainSessions.execute({ hosts: options.hosts, chosen })),
    };
  }
}
