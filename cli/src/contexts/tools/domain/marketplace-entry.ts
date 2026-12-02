import type { MarketplaceSettingsInput } from "../contract/tool-vocabulary.js";

/** These tools take only a local directory or GitHub repository; any other source gets no entry. */
export function sharedMarketplaceKey(input: MarketplaceSettingsInput): string | null {
  const { name, source } = input;
  if (source.kind !== "local" && source.kind !== "github") return null;
  return name;
}
