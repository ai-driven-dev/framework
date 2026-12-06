import type {
  AgentModelStore,
  AgentOverrides,
  AgentProviders as Providers,
} from "../../ports/agent-model-store.js";

export interface RestoreAgentProvidersRequest {
  /** What every host's provider becomes: what `RecordAgentProviders` returned, or none at all. */
  readonly providers: Providers;
  /** The tier overrides that go back with them; absent, none is kept. */
  readonly overrides?: AgentOverrides;
  /** Only names what would be forgotten. */
  readonly dryRun?: boolean;
}

/** A host saved on none had no provider to lose. */
export class RestoreAgentProviders {
  constructor(
    private readonly store: Pick<
      AgentModelStore,
      "loadProviders" | "saveProviders" | "saveOverrides"
    >
  ) {}

  async execute({
    providers,
    overrides = {},
    dryRun = false,
  }: RestoreAgentProvidersRequest): Promise<readonly string[]> {
    const saved = await this.store.loadProviders();
    const forgotten = Object.keys(saved).filter(
      (host) => saved[host] !== null && providers[host] === undefined
    );
    if (!dryRun) {
      await this.store.saveProviders(providers);
      await this.store.saveOverrides(overrides);
    }
    return forgotten;
  }
}
