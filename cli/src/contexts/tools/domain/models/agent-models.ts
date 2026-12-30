export type ModelTier = "smart" | "standard" | "light";

/** One tier at one provider, in the provider's own model id. */
export interface ModelProfile {
  readonly model: string;
  readonly effort: string;
  /** The host's own short name for the tier, which follows the provider's newest model. */
  readonly alias?: string;
}

export interface AgentModels {
  readonly tiers: Readonly<Record<ModelTier, string>>;
  /** The tier the main session runs on. */
  readonly main: ModelTier;
  /** Each shipped agent's tier, by its file name. */
  readonly roles: Readonly<Record<string, ModelTier>>;
  readonly providers: Readonly<Record<string, Readonly<Record<ModelTier, ModelProfile>>>>;
}

/** When a provider changes a model, update this table, the agent guide, and the tests. */
export const AGENT_MODELS: AgentModels = {
  tiers: {
    smart: "Judgment a fresh context must get right on its own: reviewing finished work.",
    standard: "The main session: frames the request, plans, delegates and accepts the result.",
    light:
      "Bounded work with a precise brief: exploring, executing one task, validating against criteria.",
  },
  main: "standard",
  roles: {
    explorer: "light",
    executor: "light",
    validator: "light",
    reviewer: "smart",
  },
  providers: {
    openai: {
      smart: { model: "gpt-6.1-sol", effort: "high" },
      standard: { model: "gpt-6.1-terra", effort: "medium" },
      light: { model: "gpt-6-luna", effort: "medium" },
    },
    anthropic: {
      smart: { model: "claude-opus-5-5", effort: "high", alias: "opus" },
      standard: { model: "claude-sonnet-5-5", effort: "medium", alias: "sonnet" },
      light: { model: "claude-haiku-5-5", effort: "medium", alias: "haiku" },
    },
    mistral: {
      smart: { model: "mistral-large-4", effort: "high" },
      standard: { model: "mistral-large-4", effort: "medium" },
      light: { model: "mistral-small-latest", effort: "high" },
    },
    /** OpenCode's own name for Claude reached through Claude Code's login, no API key. */
    "claude-agent": {
      smart: { model: "opus", effort: "high" },
      standard: { model: "sonnet", effort: "medium" },
      light: { model: "haiku", effort: "medium" },
    },
  },
};

/** Every provider the table defines, in its order: the order a help text names them. */
export function agentProviders(): readonly string[] {
  return Object.keys(AGENT_MODELS.providers);
}

/** Every tier the table defines, lightest first: the order a person is asked in, the table listing them smartest first. */
export function agentTiers(): readonly ModelTier[] {
  return Object.keys(AGENT_MODELS.tiers).filter(isTier).reverse();
}

/** The tier an agent of that file name runs on, or undefined for a role the table lists not. */
export function roleTier(fileName: string): ModelTier | undefined {
  const role = fileName.replace(/\.md$/, "");
  return Object.hasOwn(AGENT_MODELS.roles, role) ? AGENT_MODELS.roles[role] : undefined;
}

function isTier(name: string): name is ModelTier {
  return Object.hasOwn(AGENT_MODELS.tiers, name);
}
