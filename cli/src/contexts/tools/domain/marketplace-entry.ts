import type { MarketplaceSettingsInput } from "../contract/tool-vocabulary.js";

/** These tools express a marketplace as a local directory or a GitHub repository only, so any other source gets no entry rather than a wrong one. */
export function sharedMarketplaceKey(input: MarketplaceSettingsInput): string | null {
  const { name, source } = input;
  if (source.kind !== "local" && source.kind !== "github") return null;
  return name;
}
