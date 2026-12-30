import type { ToolBuildContract } from "../../../../shared/domain/materialization/build-contract.js";
import type {
  AgentModelAnswers,
  ModelChoice,
  RoleModels,
  TierChoice,
  TierOverrides,
} from "../../contract/tool-profile.js";
import { AGENT_MODELS, agentTiers, type ModelTier } from "../models/agent-models.js";
import { pinAgentModels } from "../models/pin-agent-models.js";

/** The user settings file where a tool reads its main session's model. */
export interface MainSessionSettings {
  readonly settingsFile: string;
  /** The JSON schema heading a file aidd creates, absent where the tool publishes none. */
  readonly schema?: string;
  /** The tool's key for the effort, absent where its settings take none. */
  readonly effortKey?: string;
}

export interface ModelsParams {
  /** The providers the tool runs, a subset of those `AGENT_MODELS` defines. */
  readonly providers: readonly string[];
  /** The tool names a model `<provider>/<model>`. */
  readonly providerPrefix?: boolean;
  /** The tool's own id for a provider it spells differently in that prefix. */
  readonly providerIds?: Readonly<Record<string, string>>;
  /** Absent, the main session's model stays the tool's choice. */
  readonly main?: MainSessionSettings;
  /** The tool's own id for a model it spells differently, by the provider's id. */
  readonly nativeModels?: Readonly<Record<string, string>>;
  /** The tool names a tier by its alias rather than the provider's model id. */
  readonly aliases?: boolean;
  /** The provider whose models a hosted catalog variant of this tool pins. */
  readonly hostedVariant?: string;
  /** Some plans of the tool refuse an agent that pins a model. */
  readonly pinRefusedOnSomePlans?: boolean;
}

function assertVariantAndAliases({ providers, aliases, hostedVariant }: ModelsParams): void {
  if (hostedVariant !== undefined && !providers.includes(hostedVariant)) {
    throw new Error(
      `Hosted variant provider "${hostedVariant}" is not among the providers the tool runs.`
    );
  }
  for (const provider of aliases === true ? providers : []) {
    const tiers = Object.values(AGENT_MODELS.providers[provider]);
    if (tiers.some(({ alias }) => alias === undefined)) {
      throw new Error(`Provider "${provider}" has no alias for every tier.`);
    }
  }
}

/** The providers whose models a tool's main session and agents run on, and how it names them. */
export class ModelsSection {
  readonly #params: ModelsParams;

  constructor(params: ModelsParams) {
    for (const provider of params.providers) {
      if (!Object.hasOwn(AGENT_MODELS.providers, provider)) {
        throw new Error(`"${provider}" is no provider AGENT_MODELS defines.`);
      }
    }
    assertVariantAndAliases(params);
    this.#params = params;
  }

  /** What an outside caller asks of these models, refusals naming the tool. */
  answersFor(toolId: string): AgentModelAnswers {
    return {
      providers: () => this.#params.providers,
      hostedVariant: () => this.#params.hostedVariant,
      supportedProvider: (provider) => this.supportedProvider(toolId, provider),
      mainModel: (provider, overrides) => {
        const { model, effort } = this.tierModel(provider, AGENT_MODELS.main, overrides);
        return this.#params.main?.effortKey === undefined ? { model } : { model, effort };
      },
      roleModels: (provider, overrides) => this.roleModels(provider, overrides),
      tierChoices: (provider) => this.tierChoices(provider),
      pinRefusedOnSomePlans: () => this.#params.pinRefusedOnSomePlans === true,
      mainSettings: () => {
        const main = this.#params.main;
        if (main === undefined) return null;
        return main.schema === undefined
          ? { file: main.settingsFile }
          : { file: main.settingsFile, schema: main.schema };
      },
      mainSettingsValues: (provider, overrides) => this.mainSettingsValues(provider, overrides),
    };
  }

  withAgentModels(
    contract: ToolBuildContract,
    toolId: string,
    { provider, overrides }: { provider: string; overrides?: TierOverrides }
  ): ToolBuildContract {
    const chosen = this.supportedProvider(toolId, provider);
    return pinAgentModels(contract, (tier) => this.tierModel(chosen, tier, overrides));
  }

  private supportedProvider(toolId: string, provider: string): string {
    const providers = this.#params.providers;
    if (!providers.includes(provider)) {
      throw new Error(
        `Provider "${provider}" is not supported for "${toolId}". Use: ${providers.join(", ")}.`
      );
    }
    return provider;
  }

  /** A tier's model and effort at the provider, in the tool's own model ids. */
  private tierModel(provider: string, tier: ModelTier, overrides?: TierOverrides): ModelChoice {
    const profile = AGENT_MODELS.providers[provider][tier];
    const prefix =
      this.#params.providerPrefix === true
        ? `${this.#params.providerIds?.[provider] ?? provider}/`
        : "";
    const chosen = overrides?.[tier];
    const model =
      chosen === undefined
        ? this.presetModel(provider, tier)
        : (this.#params.nativeModels?.[chosen] ?? chosen);
    // A chosen id that names its provider, like OpenCode's `claude-code/…`, is kept as given.
    const named = chosen !== undefined && model.includes("/");
    return {
      model: named || model.startsWith(prefix) ? model : `${prefix}${model}`,
      effort: profile.effort,
    };
  }

  /** The tier's model at the provider in the tool's spelling, before any provider prefix. */
  private presetModel(provider: string, tier: ModelTier): string {
    const { alias, model } = AGENT_MODELS.providers[provider][tier];
    const named = (this.#params.aliases === true ? alias : undefined) ?? model;
    return this.#params.nativeModels?.[named] ?? named;
  }

  /** Smartest first, as the table lists them. */
  private roleModels(provider: string, overrides?: TierOverrides): readonly RoleModels[] {
    return [...agentTiers()].reverse().flatMap((tier) => {
      const roles = rolesOf(tier);
      return roles.length === 0 ? [] : [{ roles, ...this.tierModel(provider, tier, overrides) }];
    });
  }

  /** Empty for a tool whose main session aidd leaves alone. */
  private mainSettingsValues(provider: string, overrides?: TierOverrides): Record<string, string> {
    const main = this.#params.main;
    if (main === undefined) return {};
    const { model, effort } = this.tierModel(provider, AGENT_MODELS.main, overrides);
    return main.effortKey === undefined ? { model } : { model, [main.effortKey]: effort };
  }

  private nativeSpelling(model: string): readonly string[] {
    const native = this.#params.nativeModels?.[model];
    return native === undefined ? [] : [native];
  }

  private tierChoices(provider: string): readonly TierChoice[] {
    const asked = agentTiers().filter(
      (tier) => tier !== AGENT_MODELS.main || this.#params.main !== undefined
    );
    return asked.map((tier) => {
      const { model, alias } = AGENT_MODELS.providers[provider][tier];
      const aliases = this.#params.aliases === true && alias !== undefined ? [alias] : [];
      return {
        tier,
        model: this.presetModel(provider, tier),
        roles: rolesOf(tier),
        known: [model, ...aliases, ...this.nativeSpelling(model)],
      };
    });
  }
}

/** The roles that run on `tier`, in the table's order. */
function rolesOf(tier: ModelTier): string[] {
  return Object.keys(AGENT_MODELS.roles).filter((role) => AGENT_MODELS.roles[role] === tier);
}
