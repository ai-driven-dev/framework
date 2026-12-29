import type {
  AgentChoices,
  AgentModelStore,
  AgentOverrides,
  AgentProviders,
  MainModels,
} from "../../../../src/contexts/installation/ports/agent-model-store.js";

/** The recorded providers, their overrides and main models, held in memory. */
export class InMemoryAgentModelStore implements AgentModelStore {
  /** How many times the providers and overrides were written. */
  choiceWrites = 0;

  constructor(
    public providers: AgentProviders = {},
    public mainModels: MainModels = {},
    public overrides: AgentOverrides = {}
  ) {}

  async loadChoices(): Promise<AgentChoices> {
    return { providers: { ...this.providers }, overrides: { ...this.overrides } };
  }

  async saveChoices({ providers, overrides }: AgentChoices): Promise<void> {
    this.choiceWrites += 1;
    this.providers = { ...providers };
    this.overrides = { ...overrides };
  }

  async loadMainModels(): Promise<MainModels> {
    return { ...this.mainModels };
  }

  async saveMainModels(models: MainModels): Promise<void> {
    this.mainModels = { ...models };
  }
}
