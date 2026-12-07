import type { AiToolId } from "../../../../shared/domain/tool.js";
import type { ToolCatalog } from "../../../tools/contract/tool-catalog.js";
import type {
  AgentModelStore,
  AgentOverrides,
  AgentProviders as Providers,
} from "../../ports/agent-model-store.js";

export interface RecordAgentProvidersRequest {
  readonly hosts: readonly AiToolId[];
  /** Absent, every host saves the choice of no provider. */
  readonly provider?: string;
  /** A host saved on no provider keeps the IDE's model; this wins over an absent `provider`. */
  readonly keepSaved?: boolean;
  /** The model ids chosen for tiers, saved for every host that runs a provider; absent, they are forgotten unless `keepSaved`. */
  readonly overrides?: Readonly<Record<string, string>>;
  /** Refuses what it would refuse and writes nothing. */
  readonly dryRun?: boolean;
}

export interface RecordAgentProvidersResult {
  /** The provider each host runs, for the hosts that run one. */
  readonly chosen: ReadonlyMap<string, string>;
  /** What was recorded before, for `RestoreAgentProviders` to put back. */
  readonly before: Providers;
  readonly overridesBefore: AgentOverrides;
}

/** A provider a host cannot run is refused before anything is written. */
export class RecordAgentProviders {
  constructor(
    private readonly store: Pick<
      AgentModelStore,
      "loadProviders" | "saveProviders" | "loadOverrides" | "saveOverrides"
    >,
    private readonly tools: ToolCatalog
  ) {}

  async execute({
    hosts,
    provider,
    keepSaved,
    overrides,
    dryRun = false,
  }: RecordAgentProvidersRequest): Promise<RecordAgentProvidersResult> {
    const before = await this.store.loadProviders();
    const chosen = this.chosenProviders(hosts, keepSaved === true ? before : provider);
    this.refuseModelsWithoutProvider(hosts, chosen, overrides);
    const providers = { ...before };
    for (const host of hosts) providers[host] = chosen.get(host) ?? null;
    const overridesBefore = await this.store.loadOverrides();
    if (!dryRun) {
      await this.store.saveProviders(providers);
      await this.store.saveOverrides(
        this.overridesAfter(overridesBefore, { hosts, chosen, overrides, keepSaved })
      );
    }
    return { chosen, before, overridesBefore };
  }

  private refuseModelsWithoutProvider(
    hosts: readonly AiToolId[],
    chosen: ReadonlyMap<string, string>,
    overrides: RecordAgentProvidersRequest["overrides"]
  ): void {
    if (overrides === undefined || Object.keys(overrides).length === 0) return;
    const bare = hosts.find((host) => !chosen.has(host));
    if (bare !== undefined) {
      throw new Error(
        `${bare} runs no provider, so its models cannot change. Name one with --provider.`
      );
    }
  }

  /** A host's overrides go with its provider: new ones replace them, no provider or a new preset forgets them. */
  private overridesAfter(
    before: AgentOverrides,
    {
      hosts,
      chosen,
      overrides,
      keepSaved,
    }: Pick<RecordAgentProvidersRequest, "hosts" | "overrides" | "keepSaved"> & {
      chosen: ReadonlyMap<string, string>;
    }
  ): AgentOverrides {
    const saved = { ...before };
    for (const host of hosts) {
      const kept = chosen.has(host) && keepSaved === true;
      if (chosen.has(host) && overrides !== undefined) saved[host] = overrides;
      else if (!kept) delete saved[host];
    }
    return saved;
  }

  private chosenProviders(
    hosts: readonly AiToolId[],
    named: string | Providers | undefined
  ): Map<string, string> {
    const chosen = new Map<string, string>();
    if (named === undefined) return chosen;
    for (const host of hosts) {
      const provider = this.providerOf(host, typeof named === "string" ? named : named[host]);
      if (provider !== null) chosen.set(host, provider);
    }
    return chosen;
  }

  private providerOf(host: AiToolId, saved: string | null | undefined): string | null {
    const models = this.tools.aiProfile(host).agentModels();
    if (models === null) throw new Error(`No agent provider is supported for "${host}".`);
    if (saved === null) return null;
    return models.supportedProvider(saved === undefined ? models.providers()[0] : saved);
  }
}
