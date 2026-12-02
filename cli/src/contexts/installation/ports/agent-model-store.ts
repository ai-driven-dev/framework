import type { MainModelRecord } from "./main-session-settings.js";

/** `null` is a saved choice of no provider, the IDE's own model; a tool absent from the record has never been set. */
export type AgentProviders = Partial<Record<string, string | null>>;

/** The main-session settings aidd wrote, by tool id, so unsetting restores them. */
export type MainModels = Partial<Record<string, MainModelRecord>>;

export interface AgentModelStore {
  loadProviders(): Promise<AgentProviders>;
  saveProviders(providers: AgentProviders): Promise<void>;
  loadMainModels(): Promise<MainModels>;
  saveMainModels(models: MainModels): Promise<void>;
}
