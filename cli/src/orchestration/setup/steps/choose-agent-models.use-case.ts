import type { ToolCatalog } from "../../../contexts/tools/contract/tool-catalog.js";
import type { TierChoice } from "../../../contexts/tools/contract/tool-profile.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import type { Prompter } from "../../ports/prompter.js";

export interface ChooseAgentModelsRequest {
  /** The AI tools the run installs. */
  readonly hosts: readonly AiToolId[];
}

/** The hosts a choice applies to; no provider is the IDE's own model. */
export interface AgentModelsChoice {
  readonly hosts: readonly AiToolId[];
  readonly provider: string | undefined;
  /** The model ids typed over the preset's, by tier. */
  readonly overrides?: Readonly<Record<string, string>>;
}

type Kind = "keep" | "session" | "custom" | `preset:${string}`;

/** One question: the session's model, a preset, or a preset with each tier's model changed. */
export class ChooseAgentModels {
  constructor(
    private readonly prompter: Prompter,
    private readonly tools: ToolCatalog,
    private readonly saved: {
      providers(): Promise<Readonly<Record<string, string | null | undefined>>>;
    }
  ) {}

  /** Asked of a person at a terminal. Undefined when nothing is asked or the answer changes nothing. */
  async execute({ hosts }: ChooseAgentModelsRequest): Promise<AgentModelsChoice | undefined> {
    const runners = hosts.filter((host) => this.tools.aiProfile(host).agentModels() !== null);
    if (runners.length === 0) return undefined;
    const providers = this.tools
      .agentProviders()
      .filter((provider) => this.runnersOf(runners, provider).length > 0);
    const pinned = await this.pinnedProviders(runners);
    const kind = await this.prompter.select<Kind>("Agent models:", [
      ...(pinned.length === 0
        ? [{ name: "Keep the session's model", value: "session" as const }]
        : [
            { name: `Keep current (${pinned.join(", ")})`, value: "keep" as const },
            { name: "Use the IDE's model (unpin)", value: "session" as const },
          ]),
      ...providers.map((provider) => ({
        name: `Preset ${provider} (${this.runnersOf(runners, provider).join(", ")})`,
        value: `preset:${provider}` as const,
      })),
      { name: "Custom, from a preset", value: "custom" },
    ]);
    if (kind === "keep") return undefined;
    if (kind === "session") return this.useSessionModel(runners);
    if (kind !== "custom") {
      const provider = kind.slice("preset:".length);
      return { hosts: this.runnersOf(runners, provider), provider };
    }
    const provider = await this.presetToStartFrom(providers);
    const customHosts = this.runnersOf(runners, provider);
    const overrides = await this.askTiers(customHosts, provider);
    return {
      hosts: customHosts,
      provider,
      ...(Object.keys(overrides).length === 0 ? {} : { overrides }),
    };
  }

  private runnersOf(hosts: readonly AiToolId[], provider: string): AiToolId[] {
    return hosts.filter((host) =>
      this.tools.aiProfile(host).agentModels()?.providers().includes(provider)
    );
  }

  /** The distinct providers the hosts are saved on. */
  private async pinnedProviders(hosts: readonly AiToolId[]): Promise<string[]> {
    const saved = await this.saved.providers();
    const providers = hosts.flatMap((host) => saved[host] ?? []);
    return [...new Set(providers)];
  }

  private async useSessionModel(
    hosts: readonly AiToolId[]
  ): Promise<AgentModelsChoice | undefined> {
    const saved = await this.saved.providers();
    const pinned = hosts.filter((host) => (saved[host] ?? null) !== null);
    return pinned.length === 0 ? undefined : { hosts: pinned, provider: undefined };
  }

  private async presetToStartFrom(providers: readonly string[]): Promise<string> {
    const [only, ...others] = providers;
    if (only !== undefined && others.length === 0) return only;
    return this.prompter.select(
      "Start from which preset?",
      providers.map((provider) => ({ name: provider, value: provider }))
    );
  }

  /** The first host that takes a tier names its model and agents. */
  private tiersOf(hosts: readonly AiToolId[], provider: string): Map<string, TierChoice> {
    const asked = new Map<string, TierChoice>();
    const choices = hosts.flatMap(
      (host) => this.tools.aiProfile(host).agentModels()?.tierChoices(provider) ?? []
    );
    for (const choice of choices) if (!asked.has(choice.tier)) asked.set(choice.tier, choice);
    return asked;
  }

  private async askTiers(
    hosts: readonly AiToolId[],
    provider: string
  ): Promise<Record<string, string>> {
    const asked = this.tiersOf(hosts, provider);
    const overrides: Record<string, string> = {};
    for (const tier of this.tools.agentTiers()) {
      const choice = asked.get(tier);
      const answer = choice === undefined ? "" : await this.askTier(choice);
      if (answer !== "") overrides[tier] = answer;
    }
    return overrides;
  }

  /** Empty where Enter kept the preset's model. */
  private async askTier({ tier, model, roles }: TierChoice): Promise<string> {
    const agents = roles.length === 0 ? "main session" : roles.join(", ");
    const answer = (await this.prompter.input(`${tier}: ${agents}`, model)).trim();
    return answer === model ? "" : answer;
  }
}
