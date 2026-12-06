import type {
  AgentModelStore,
  AgentOverrides,
  AgentProviders,
  MainModels,
} from "../../../../src/contexts/installation/ports/agent-model-store.js";

/** The recorded providers and main models, held in memory. */
export class InMemoryAgentModelStore implements AgentModelStore {
  constructor(
    public providers: AgentProviders = {},
    public mainModels: MainModels = {},
    public overrides: AgentOverrides = {}
  ) {}

  async loadOverrides(): Promise<AgentOverrides> {
    return { ...this.overrides };
  }

  async saveOverrides(overrides: AgentOverrides): Promise<void> {
    this.overrides = { ...overrides };
  }

  async loadProviders(): Promise<AgentProviders> {
    return { ...this.providers };
  }

  async saveProviders(providers: AgentProviders): Promise<void> {
    this.providers = { ...providers };
  }

  async loadMainModels(): Promise<MainModels> {
    return { ...this.mainModels };
  }

  async saveMainModels(models: MainModels): Promise<void> {
    this.mainModels = { ...models };
  }
}
