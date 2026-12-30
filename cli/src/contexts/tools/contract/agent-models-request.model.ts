import type { AiToolId } from "../../../shared/domain/tool.js";
import type { ToolCatalog } from "./tool-catalog.js";
import type { TierOverrides } from "./tool-profile.js";

function tierOverrides(raw: string | undefined, catalog: ToolCatalog): TierOverrides | undefined {
  if (raw === undefined) return undefined;
  const refused = () =>
    new Error(
      `--model takes tier=model pairs, comma-separated: ${catalog
        .agentTiers()
        .map((tier) => `${tier}=<id>`)
        .join(",")}.`
    );
  const overrides: Record<string, string> = {};
  for (const pair of raw.split(",")) {
    const [tier = "", ...rest] = pair.split("=");
    const model = rest.join("=").trim();
    if (model === "" || tier.trim() === "" || Object.hasOwn(overrides, tier.trim()))
      throw refused();
    if (!catalog.agentTiers().includes(tier.trim())) {
      throw new Error(`Unknown tier "${tier.trim()}". Use: ${catalog.agentTiers().join(", ")}.`);
    }
    overrides[tier.trim()] = model;
  }
  return overrides;
}

/** A provider or tier no tool knows, or a provider a tool does not run, is refused before anything is built. */
export function agentModelsRequest(
  named: { provider?: string | undefined; models?: string | undefined },
  aiTools: readonly string[],
  catalog: ToolCatalog
): {
  hosts: AiToolId[];
  provider: string | undefined;
  overrides: TierOverrides | undefined;
  runnable: AiToolId[];
} {
  const overrides = tierOverrides(named.models, catalog);
  const runsAgents = (id: AiToolId) => catalog.aiProfile(id).agentModels() !== null;
  const hosts = aiTools.flatMap((raw) => {
    const id = catalog.aiToolId(raw);
    return id !== null && runsAgents(id) ? [id] : [];
  });
  const provider = named.provider === "none" ? undefined : named.provider;
  const known = catalog.agentProviders();
  if (provider !== undefined && !known.includes(provider)) {
    throw new Error(`Unknown provider "${provider}". Use: ${known.join(", ")}, or none.`);
  }
  if (provider !== undefined) {
    for (const host of hosts) catalog.aiProfile(host).agentModels()?.supportedProvider(provider);
  }
  return {
    hosts,
    provider,
    overrides,
    runnable: catalog.idsInCanonicalOrder("ai").filter(runsAgents),
  };
}
