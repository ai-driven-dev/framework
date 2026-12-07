import type { TierOverrides } from "../../tools/contract/tool-profile.js";
import type { MainModelRecord } from "./main-session-settings.js";

/** `null` is a saved choice of no provider, the IDE's own model; absent was never set. */
export type AgentProviders = Partial<Record<string, string | null>>;

/** The model ids a person chose for a tier, by tool id; a tier absent keeps the preset's. */
export type AgentOverrides = Partial<Record<string, TierOverrides>>;

/** The main-session settings aidd wrote, by tool id, so unsetting restores them. */
export type MainModels = Partial<Record<string, MainModelRecord>>;

/** Each host's provider with the tier models that apply to it, read and written as one record. */
export interface AgentChoices {
  readonly providers: AgentProviders;
  readonly overrides: AgentOverrides;
}

export interface AgentModelStore {
  loadChoices(): Promise<AgentChoices>;
  saveChoices(choices: AgentChoices): Promise<void>;
  loadMainModels(): Promise<MainModels>;
  saveMainModels(models: MainModels): Promise<void>;
}
